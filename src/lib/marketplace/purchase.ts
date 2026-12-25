import {guardPersonalOrder} from "@/lib/purchases/recovery";
import { checkMarketplace, ServiceClosed } from "@/lib/security/capabilities";
import { requireProgramme } from "@/lib/security/programmes";
import type { Pool } from "pg";
import { sendExternalAlert } from "@/lib/alerts/externalAlert";
import { query, withTransaction } from "@/lib/db";
import { IdempotencyConflictError, withIdempotency } from "@/lib/idempotency";
import { getUserWalletAccount, getPlatformAccount } from "@/lib/ledger/accounts";
import { postJournal } from "@/lib/ledger/postJournal";
import { getBalance } from "@/lib/ledger/balance";
import {
  InsufficientBalanceError,
  isWalletInsufficientError,
  settleReservation,
  releaseReservation,
} from "@/lib/ledger/reservations";
import { checkVelocityLimits } from "@/lib/limits/checkLimits";
import { usdMinorToNgnMinor } from "@/lib/fx";
import { isCircuitOpen } from "@/lib/http/resilientHttp";
import { getAdapterById } from "@/vendors/registry";



import { recordAffiliateCommission } from "@/lib/agents/agentProgram";
import { selectSuppliers, type SupplierOption } from "./selection";
import { runFailover, type AttemptRecord } from "./failover";

const CURRENCY = "NGN";

export class ProductNotFoundError extends Error {
  constructor() {
    super("Product not available");
    this.name = "ProductNotFoundError";
  }
}
export class NoSupplierError extends Error {
  constructor() {
    super("This product is temporarily out of stock");
    this.name = "NoSupplierError";
  }
}

export interface MarketplacePurchaseInput {
  userId: string;
  catalogProductId: string;
  repeatOf?:string;
  idempotencyKey: string;
  quote?: { walletMinor?:number; priceMinor: number; currency: string; operator: string | null; dataAmount: number; validity: number };
}

export interface MarketplacePurchaseResult {
  txnId: string;
  status: "delivered" | "pending" | "failed";
  supplierId?: string; // internal — never surfaced to the customer
}

// Build the ranked supplier options for a product: its live SKUs joined to the
// supplier's health (vendors row + circuit breaker).
async function supplierOptions(catalogProductId: string): Promise<SupplierOption[]> {
  const { rows } = await query<{
    supplier_product_id: string;
    supplier_id: string;
    supplier_sku: string;
    supplier_cost_minor: string;
    currency: string;
    stock_status: string;
    api_status: string;
    active: boolean;
    purchase_priority: number;
    success_rate: string | null;
    average_response_ms: number | null;
    enabled: boolean;
    healthy: boolean;
    maintenance: boolean;
  }>(
    `SELECT sp.id AS supplier_product_id, sp.supplier_id, sp.supplier_sku, sp.supplier_cost_minor,
            sp.currency, sp.stock_status, sp.api_status, sp.active, sp.purchase_priority,
            v.success_rate, v.average_response_ms, v.enabled, v.healthy, v.maintenance
       FROM supplier_products sp
       JOIN vendors v ON v.id = sp.supplier_id
      WHERE sp.catalog_product_id = $1`,
    [catalogProductId]
  );

  return rows.map((r) => ({
    supplierProductId: r.supplier_product_id,
    supplierId: r.supplier_id,
    supplierSku: r.supplier_sku,
    costMinor: Number(r.supplier_cost_minor),
    currency: r.currency,
    stockStatus: r.stock_status,
    apiStatus: r.api_status,
    active: r.active,
    purchasePriority: r.purchase_priority,
    successRate: r.success_rate == null ? null : Number(r.success_rate),
    averageResponseMs: r.average_response_ms,
    supplierEnabled: r.enabled && !r.maintenance,
    supplierHealthy: r.healthy,
    circuitOpen: isCircuitOpen(r.supplier_id),
  }));
}

// Roll the supplier's success rate + average latency forward from its recent
// attempts, so selection keeps improving without a separate job.
async function refreshSupplierStats(supplierId: string): Promise<void> {
  await query(
    `UPDATE vendors v SET
        success_rate = s.rate,
        average_response_ms = s.avg_ms
       FROM (
         SELECT AVG((status = 'success')::int)::numeric(5,4) AS rate,
                AVG(latency_ms)::int AS avg_ms
           FROM purchase_attempts
          WHERE supplier_id = $1 AND created_at >= now() - interval '30 days'
       ) s
      WHERE v.id = $1`,
    [supplierId]
  );
}

// Buy a marketplace product. Reserves the customer price, then tries suppliers in
// the ranked order until one delivers (or accepts as pending), logging every
// attempt. On total failure the hold is released. The customer never learns which
// supplier fulfilled — or that others failed.
export async function marketplacePurchase(input: MarketplacePurchaseInput): Promise<MarketplacePurchaseResult> {
  requireProgramme();
  const prior = (await query("SELECT id,type,recipient,status FROM transactions WHERE user_id=$1 AND idempotency_key=$2",
    [input.userId,input.idempotencyKey])).rows[0];
  if (prior) {
    if (prior.type !== "esim" || prior.recipient?.catalogProductId !== input.catalogProductId ||
        JSON.stringify(prior.recipient.quote ?? null, Object.keys(prior.recipient.quote ?? {}).sort()) !==
        JSON.stringify(input.quote ?? null, Object.keys(input.quote ?? {}).sort())) throw new IdempotencyConflictError(input.idempotencyKey);
    return { txnId: prior.id, status: prior.status === "delivered" ? "delivered" : prior.status === "failed" ? "failed" : "pending" };
  }
  return withIdempotency<MarketplacePurchaseResult>(`mktpurchase:${input.userId}:${input.idempotencyKey}`, { ...input }, async () => {
    // Load the listing + its display price (already derived by the pricing engine).
    const { rows: prodRows } = await query<{
      display_price_minor: string | null;
      currency: string;
      recommended_supplier_id: string | null;
      active: boolean;
      data_amount: string;
      validity: number;
      display_name: string;
      operator: string | null;
      fingerprint: string;
    }>(
      `SELECT operator, fingerprint, display_price_minor, currency, recommended_supplier_id, active, data_amount, validity, display_name
         FROM catalog_products WHERE id = $1 AND category='esim'`,
      [input.catalogProductId]
    );
    const product = prodRows[0];
    if (!product || !product.active || product.display_price_minor == null) throw new ProductNotFoundError();

    const q = input.quote;
    if (!["NGN","USD"].includes(product.currency) || (q && (q.priceMinor !== Number(product.display_price_minor) ||
      q.currency !== product.currency || q.operator !== product.operator || q.dataAmount !== Number(product.data_amount) ||
      q.validity !== product.validity))) throw new ProductNotFoundError();
    const chain = selectSuppliers(await supplierOptions(input.catalogProductId), {
      recommendedSupplierId: product.recommended_supplier_id,
    }).chain;
    if (chain.length === 0) throw new NoSupplierError();

    // Customer pays the display price (USD) from their NGN wallet at today's rate.
    const priceMinorUsd = Number(product.display_price_minor);
    const chargeMinorNgn = product.currency === "USD" ? await usdMinorToNgnMinor(priceMinorUsd) : priceMinorUsd;

    if(q?.walletMinor!==undefined && q.walletMinor!==chargeMinorNgn) throw new ProductNotFoundError();
    await checkMarketplace(input.userId,input.catalogProductId,chain[0].supplierId,chargeMinorNgn);
    await checkVelocityLimits(input.userId, chargeMinorNgn, CURRENCY);

    const walletAccountId = await getUserWalletAccount(input.userId, CURRENCY);
    const reserveAccountId = await getPlatformAccount(CURRENCY, "reserve");
    if ((await getBalance(walletAccountId)) < chargeMinorNgn) throw new InsufficientBalanceError();

    const recipient = {
      catalogProductId: input.catalogProductId,
      quote: input.quote,
      displayCurrency: product.currency,
      displayAmountMinor: priceMinorUsd,
      dataMb: Math.round(Number(product.data_amount) * 1024),
      validityDays: product.validity,
    };

    const txnId = await withTransaction(async client => {
      if(input.quote) await guardPersonalOrder(client,input.userId,"esim",input.catalogProductId,chargeMinorNgn,input.repeatOf);
      const { rows } = await client.query(
        `INSERT INTO transactions (user_id,idempotency_key,type,status,currency,amount_minor,recipient)
         VALUES ($1,$2,'esim','pending_vendor',$3,$4,$5) RETURNING id`,
        [input.userId,input.idempotencyKey,CURRENCY,chargeMinorNgn,recipient]);
      const id = rows[0].id;
      const hold = await postJournal({ txnId:id, journalType:"reservation", description:"Reservation for " + product.display_name,
        entries:[{ accountId:walletAccountId, amountMinor:-chargeMinorNgn, currency:CURRENCY },
          { accountId:reserveAccountId, amountMinor:chargeMinorNgn, currency:CURRENCY }] },client);
      await client.query(`INSERT INTO reservations (txn_id,user_id,wallet_account_id,reserve_account_id,amount_minor,currency,reservation_journal_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`,[id,input.userId,walletAccountId,reserveAccountId,chargeMinorNgn,CURRENCY,hold.journalId]);
      await prepare(client,id,chain[0],1);
      return id as string;
    }).catch(err => { if (isWalletInsufficientError(err)) throw new InsufficientBalanceError(); throw err; });

    async function prepare(client: Pick<Pool,"query">, id: string, supplier: SupplierOption, n: number) {
      if (n===1) await checkMarketplace(input.userId,input.catalogProductId,supplier.supplierId,chargeMinorNgn,client);
      const valid = await client.query(`SELECT 1 FROM supplier_products s JOIN catalog_products c ON c.id=s.catalog_product_id
        JOIN vendors v ON v.id=s.supplier_id WHERE c.id=$1 AND c.active AND c.fingerprint=$2 AND c.operator IS NOT DISTINCT FROM $3
        AND c.display_price_minor=$4 AND c.currency=$5 AND c.data_amount=$6 AND c.validity=$7
        AND s.id=$8 AND s.supplier_id=$9 AND s.supplier_sku=$10 AND s.active AND v.enabled AND v.healthy AND NOT v.maintenance
        AND s.api_status <> 'down' AND s.stock_status='in_stock' AND s.supplier_cost_minor=$11
        AND s.currency=$12 AND s.currency=c.currency AND s.supplier_cost_minor>0 AND s.supplier_cost_minor<=c.display_price_minor FOR SHARE`,
        [input.catalogProductId,product.fingerprint,product.operator,priceMinorUsd,product.currency,product.data_amount,
          product.validity,supplier.supplierProductId,supplier.supplierId,supplier.supplierSku,supplier.costMinor,supplier.currency]);
      if (!valid.rowCount) throw new NoSupplierError();
      await client.query(`INSERT INTO purchase_attempts(txn_id,catalog_product_id,supplier_id,attempt_no,status,instruction_ref,
        supplier_product_id,supplier_sku,checked_at) VALUES ($1,$2,$3,$4,'submitted',$5,$6,$7,now())`,
        [id,input.catalogProductId,supplier.supplierId,n,id+":"+n,supplier.supplierProductId,supplier.supplierSku]);
      await client.query("UPDATE transactions SET vendor=$2, recipient=recipient || $3::jsonb WHERE id=$1",
        [id,supplier.supplierId,{ planExternalId:supplier.supplierSku,supplierProductId:supplier.supplierProductId }]);
    }

    const result = await runFailover(chain, async (supplier,n) => {
      const reference = txnId + ":" + n;
      try {
        await checkMarketplace(input.userId,input.catalogProductId,supplier.supplierId,chargeMinorNgn);
      } catch (e) {
        if (!(e instanceof ServiceClosed)) throw e;
        // No provider call was made for this attempt. Stop the chain here.
        await withTransaction(async client=>{
          const stopped=await client.query("UPDATE purchase_attempts SET status='failed' WHERE instruction_ref=$1 AND status='submitted' RETURNING id",[reference]);
          if (!stopped.rowCount || !(await releaseReservation(txnId,{reason:"service_closed"},client)).released) throw new Error("Review order");
        });
        return {status:"unknown" as const};
      }
      const adapter = getAdapterById(supplier.supplierId);
      const started = Date.now();
      const response = adapter ? await adapter.purchase({ reference, serviceType:"esim", network:supplier.supplierSku,
        phone:"na", planExternalId:supplier.supplierSku, amountMinor:chargeMinorNgn, currency:CURRENCY }).catch(() => null) : null;
      const rejected = !adapter || (response?.status === "failed" && response.notAccepted === true && !response.vendorRef);
      const ref = typeof response?.vendorRef === "string" && response.vendorRef.trim() ? response.vendorRef : null;
      const delivered = response?.status === "delivered" && ref && response.token;
      const status = rejected ? "failed" : delivered ? "success" : ref ? "pending" : "unknown";
      const record: AttemptRecord = { ...supplier,attemptNo:n,status,vendorRef:ref ?? undefined,token:response?.token };
      if (delivered) {
        await complete(txnId,input.userId,record,recipient.dataMb,recipient.validityDays,chargeMinorNgn);
      } else {
        await withTransaction(async client => {
          const changed = await client.query(`UPDATE purchase_attempts SET status=$2,vendor_ref=$3,latency_ms=$4,checked_at=now()
             WHERE instruction_ref=$1 AND status='submitted' RETURNING id`,[reference,status,ref,Date.now()-started]);
          if (!changed.rowCount) throw new Error("Order already reconciled");
          if (rejected) {
            if (n < Math.min(chain.length,3)) await prepare(client,txnId,chain[n],n+1);
            else if (!(await releaseReservation(txnId,{ reason:"suppliers_declined" },client)).released) throw new Error("Missing hold");
          } else if (ref) await client.query("UPDATE transactions SET vendor_ref=$2 WHERE id=$1",[txnId,ref]);
        });
      }
      return record;
    });
    for (const a of result.attempts) await refreshSupplierStats(a.supplierId).catch(() => {});
    if (result.outcome==="pending" && (await query("SELECT 1 FROM transactions WHERE id=$1 AND status='failed'",[txnId])).rowCount)
      return {txnId,status:"failed"};
    return { txnId,status:result.outcome,supplierId:result.winner?.supplierId };
  });
}

async function complete(txnId:string,userId:string,winner:AttemptRecord,mb:number,days:number,amount:number) {

  const applied = await withTransaction(async client => {
    const claimed = await client.query(`UPDATE purchase_attempts SET status='success', vendor_ref=$2, checked_at=now()
      WHERE instruction_ref=$1 AND status IN ('submitted','unknown','pending') AND (vendor_ref IS NULL OR vendor_ref=$2)
        AND supplier_id=$3 AND supplier_sku=$4 RETURNING id`,[txnId+":"+winner.attemptNo,winner.vendorRef,winner.supplierId,winner.supplierSku]);
    if (!claimed.rowCount) return false;
    if (!(await settleReservation(txnId,winner,client)).settled) throw new Error("Missing order hold");
    const iccid=winner.token;
    await client.query(`INSERT INTO esims (user_id,txn_id,provider,plan_external_id,iccid,smdp_address,matching_id,activation_code,status,total_mb,expires_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'issued',$9,now()+$10::int*interval '1 day')`,
      [userId,txnId,winner.supplierId,winner.supplierSku,iccid,null,null,null,mb,days]);
    if (["mock_vtu","mock_vtu_2"].includes(winner.supplierId)) {
      await client.query("INSERT INTO esim_lab_profiles(txn_id,provider,order_ref) VALUES ($1,$2,$3)",[txnId,winner.supplierId,winner.vendorRef]);
    }
    await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'marketplace_purchase_delivered','transaction',$2,$3)",
      [userId,txnId,{ supplierId:winner.supplierId,attempt:winner.attemptNo }]);
    return true;
  });
  if (applied) await recordAffiliateCommission(userId,txnId,amount,CURRENCY).catch(() => {});
}

export async function recoverSupplierOrders() {
  const { rows } = await query(`SELECT a.*,t.user_id,t.amount_minor,t.recipient,t.currency
    FROM purchase_attempts a JOIN transactions t ON t.id=a.txn_id JOIN reservations r ON r.txn_id=t.id
    WHERE a.instruction_ref IS NOT NULL AND a.status IN ('submitted','unknown','pending')
      AND a.checked_at < now()-interval '5 minutes' AND t.vendor=a.supplier_id AND t.type='esim'
      AND t.status='pending_vendor' AND t.currency='NGN' AND r.status='held' AND r.user_id=t.user_id
      AND r.amount_minor=t.amount_minor AND r.currency=t.currency AND t.recipient->>'planExternalId'=a.supplier_sku
      AND t.recipient->>'catalogProductId'=a.catalog_product_id::text
      AND t.recipient->>'supplierProductId'=a.supplier_product_id::text ORDER BY a.checked_at LIMIT 100`);
  for (const a of rows) {
    try {
      const adapter = getAdapterById(a.supplier_id);
      const proof = await adapter?.lookupOrder?.(a.instruction_ref);
      const verified = proof && proof.reference === a.instruction_ref && proof.supplierId === a.supplier_id &&
        proof.sku === a.supplier_sku && proof.amountMinor === Number(a.amount_minor) && proof.currency === a.currency &&
        (!a.vendor_ref || proof.vendorRef === a.vendor_ref);
      if (verified && proof.status === "failed" && proof.notAccepted === true && !a.vendor_ref && !proof.vendorRef) {
        await withTransaction(async client => {
          const claimed = await client.query("UPDATE purchase_attempts SET status='failed' WHERE id=$1 AND status IN ('unknown','submitted') AND vendor_ref IS NULL RETURNING id",[a.id]);
          if (claimed.rowCount && !(await releaseReservation(a.txn_id,{ reason:"supplier_not_accepted" },client)).released)
            throw new Error("Missing order hold");
        });
        continue;
      }
      if (verified && proof.status === "delivered" && proof.token && proof.vendorRef?.trim()) {
        await complete(a.txn_id,a.user_id,{ supplierId:a.supplier_id,supplierSku:a.supplier_sku,
          supplierProductId:a.supplier_product_id,attemptNo:a.attempt_no,status:"success",vendorRef:proof.vendorRef,token:proof.token },
          a.recipient.dataMb,a.recipient.validityDays,Number(a.amount_minor));
        continue;
      }
    } catch { /* Never infer rejection from an unavailable supplier or a posting failure. */ }
    const changed = await query(`UPDATE purchase_attempts SET checked_at=now(),escalated_at=COALESCE(escalated_at,now())
      WHERE id=$1 AND status IN ('submitted','pending','unknown') AND checked_at < now()-interval '5 minutes' RETURNING id`,[a.id]);
    if (changed.rowCount && !a.escalated_at) await sendExternalAlert("provider_outage","Supplier order needs reconciliation",
      { txnId:a.txn_id }).catch(() => {});
  }
  return rows.length;
}
