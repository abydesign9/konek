import { query, withTransaction } from "@/lib/db";
import { checkMarketplace } from "@/lib/security/capabilities";
import { simulationAllowed, requireProgramme } from "@/lib/security/programmes";
import { checkVelocityLimits } from "@/lib/limits/checkLimits";
import { getOrCreateAccount } from "@/lib/ledger/accounts";
import { postJournal } from "@/lib/ledger/postJournal";
import { settleReservation } from "@/lib/ledger/reservations";
import type { Pool } from "pg";

type Client=Pick<Pool,"query">;
type Action={action:"inspect"|"cancel"} | {action:"topup";beforeMb:number;price:number;mb:number;key:string;expiresAt:string};
const blocked=()=>new Error("Service unavailable");
const profileSql=`SELECT t.user_id,t.id,t.amount_minor,t.currency,t.journal_id,t.vendor,t.vendor_ref,
 t.status AS payment,e.status,e.used_mb,e.total_mb,e.expires_at,e.plan_external_id,l.revealed_at,
 t.recipient->>'catalogProductId' AS product,t.recipient->>'supplierProductId' AS sku,
 e.expires_at>clock_timestamp() AS current
 FROM transactions t JOIN esims e ON e.txn_id=t.id AND e.user_id=t.user_id AND e.iccid=t.token AND e.provider=t.vendor
 JOIN esim_lab_profiles l ON l.txn_id=t.id AND l.provider=t.vendor AND l.order_ref=t.vendor_ref
 WHERE t.id=$1 AND t.user_id=$2 AND t.type='esim' AND t.currency='NGN'
 AND t.recipient->>'businessAccountId' IS NULL FOR UPDATE OF t,e,l`;

async function audit(c:Client,id:string,actor:string,action:string,detail:object) {
  await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,$2,'transaction',$3,$4)",[actor,action,id,detail]);
}

export async function serviceOrder(user:string,id:string,input:Action) {
  if(!simulationAllowed()) throw blocked();
  if(input.action==="topup") {
    requireProgramme();
    if(!Number.isSafeInteger(input.price)||input.price<=0||!/^[-a-f0-9]{36}$/i.test(input.key)) throw blocked();
  }
  return withTransaction(async c=>{
    const r=(await c.query(profileSql,[id,user])).rows[0];
    if(!r) throw blocked();
    const cancellation=(await c.query("SELECT * FROM esim_cancellations WHERE txn_id=$1",[id])).rows[0];
    if(cancellation) {
      if(input.action==="topup") throw blocked();
      return {stage:cancellation.refund_journal?"refunded":cancellation.credit_ref?"credited":cancellation.cancelled_at?"cancelled":"requested"};
    }
    if(r.payment!=="delivered" || !r.journal_id || !r.current ||
      (await c.query("SELECT 1 FROM refund_cases WHERE txn_id=$1 UNION ALL SELECT 1 FROM refund_requests WHERE txn_id=$1",[id])).rowCount) throw blocked();
    const unused=r.status==="issued" && !r.revealed_at && Number(r.used_mb)===0 &&
      !(await c.query("SELECT 1 FROM esim_additions WHERE original_id=$1",[id])).rowCount;
    if(input.action==="cancel") {
      requireProgramme();
      if(!unused) throw blocked();
      await c.query(`INSERT INTO esim_cancellations(txn_id,provider,order_ref,original_journal,amount_minor,currency)
        VALUES ($1,$2,$3,$4,$5,$6)`,[id,r.vendor,r.vendor_ref,r.journal_id,r.amount_minor,r.currency]);
      await audit(c,id,user,"esim_cancellation_requested",{});
      return {stage:"requested"};
    }
    if(unused) {
      if(input.action!=="inspect") throw blocked();
      return {stage:"unused"};
    }
    if(input.action==="topup") {
      const prior=(await c.query(`SELECT t.id,t.amount_minor,a.original_id,a.added_mb,a.before_mb FROM transactions t
        LEFT JOIN esim_additions a ON a.txn_id=t.id WHERE t.user_id=$1 AND t.idempotency_key=$2`,[user,"addon:"+input.key])).rows[0];
      if(prior) {
        if(prior.original_id!==id || Number(prior.added_mb)!==input.mb || Number(prior.before_mb)!==input.beforeMb ||
          Number(prior.amount_minor)!==input.price || new Date(r.expires_at).toISOString()!==input.expiresAt) throw blocked();
        return {stage:"added",receipt:prior.id};
      }
    }
    if(!["active","depleted"].includes(r.status)||!r.revealed_at||!r.total_mb) throw blocked();
    // Only same-profile, same-SKU NGN fixture extensions with unchanged expiry.
    const offer=(await c.query(`SELECT p.display_price_minor AS price,p.data_amount FROM catalog_products p
      JOIN supplier_products s ON s.catalog_product_id=p.id
      WHERE p.id=$1 AND s.id=$2 AND s.supplier_id=$3 AND s.supplier_sku=$4 AND p.category='esim'
        AND p.active AND s.active AND p.currency='NGN' AND s.currency='NGN' AND s.stock_status='in_stock'
        AND s.api_status='ok' AND s.supplier_cost_minor>0 AND s.supplier_cost_minor<=p.display_price_minor FOR SHARE`,
      [r.product,r.sku,r.vendor,r.plan_external_id])).rows[0];
    if(!offer) throw blocked();
    const price=Number(offer.price),mb=Math.round(Number(offer.data_amount)*1024),beforeMb=Number(r.total_mb);
    const expiresAt=new Date(r.expires_at).toISOString();
    if(!Number.isSafeInteger(mb)||mb<=0||!Number.isSafeInteger(beforeMb+mb)) throw blocked();
    await checkMarketplace(user,r.product,r.vendor,price,c);
    if(input.action==="inspect") return {stage:"available",price,mb,beforeMb,expiresAt};
    if(input.action!=="topup"||input.price!==price||input.mb!==mb||input.beforeMb!==beforeMb||input.expiresAt!==expiresAt) throw blocked();
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["esim-addon:"+user]);
    await checkVelocityLimits(user,price,"NGN");
    const wallet=await getOrCreateAccount("user",user,"NGN","wallet",c);
    const reserve=await getOrCreateAccount("platform",null,"NGN","reserve",c);
    const txnId=(await c.query(`INSERT INTO transactions(user_id,idempotency_key,type,status,currency,amount_minor,vendor,recipient)
      VALUES ($1,$2,'esim_topup','pending_vendor','NGN',$3,$4,$5) RETURNING id`,
      [user,"addon:"+input.key,price,r.vendor,{originalId:id,dataMb:mb}])).rows[0].id;
    const {journalId}=await postJournal({txnId,journalType:"reservation",description:"eSIM data extension",entries:[
      {accountId:wallet,currency:"NGN",amountMinor:-price},{accountId:reserve,currency:"NGN",amountMinor:price}]},c);
    await c.query(`INSERT INTO reservations(txn_id,user_id,wallet_account_id,reserve_account_id,amount_minor,currency,reservation_journal_id)
      VALUES ($1,$2,$3,$4,$5,'NGN',$6)`,[txnId,user,wallet,reserve,price,journalId]);
    // Local simulator only. The allowance and its wallet settlement commit together.
    await c.query("INSERT INTO esim_additions VALUES ($1,$2,$3,$4)",[txnId,id,mb,beforeMb]);
    const changed=await c.query(`UPDATE esims SET total_mb=total_mb+$2,status='active',updated_at=now()
      WHERE txn_id=$1 AND expires_at>clock_timestamp()`,[id,mb]);
    if(!changed.rowCount || !(await settleReservation(txnId,{vendorRef:"lab-addon-"+txnId},c)).settled) throw blocked();
    await audit(c,id,user,"esim_data_added",{txnId,mb,price});
    return {stage:"added",receipt:txnId};
  });
}

// Each worker pass records one distinct simulated supplier event. No live connector.
export async function reconcileCancellations() {
  if(!simulationAllowed()) return 0;
  const due=await query(`SELECT txn_id,request_id,cancelled_at FROM esim_cancellations
    WHERE credited_at IS NULL ORDER BY requested_at LIMIT 50`);
  let count=0;
  for(const item of due.rows) {
    await withTransaction(async c=>{
      const row=(await c.query(`SELECT t.user_id,e.status,l.revealed_at,e.used_mb FROM transactions t
        JOIN esims e ON e.txn_id=t.id AND e.user_id=t.user_id AND e.iccid=t.token AND e.provider=t.vendor
        JOIN esim_lab_profiles l ON l.txn_id=t.id AND l.provider=t.vendor AND l.order_ref=t.vendor_ref
        JOIN esim_cancellations x ON x.txn_id=t.id AND x.provider=t.vendor AND x.order_ref=t.vendor_ref
        AND x.amount_minor=t.amount_minor AND x.currency=t.currency AND x.original_journal=t.journal_id
        WHERE t.id=$1 AND t.status='delivered' AND t.type='esim' AND t.recipient->>'businessAccountId' IS NULL
        AND x.request_id=$2 AND x.credited_at IS NULL AND (x.cancelled_at IS NULL)=$3 FOR UPDATE SKIP LOCKED`,
        [item.txn_id,item.request_id,!item.cancelled_at])).rows[0];
      if(!row || row.revealed_at || Number(row.used_mb)!==0 || row.status!==(item.cancelled_at?"revoked":"issued")) return;
      if(!item.cancelled_at) {
        await c.query("UPDATE esims SET status='revoked',updated_at=now() WHERE txn_id=$1",[item.txn_id]);
        await c.query("UPDATE esim_cancellations SET cancelled_at=now() WHERE txn_id=$1",[item.txn_id]);
      } else {
        await c.query("UPDATE esim_cancellations SET credited_at=now(),credit_ref=$2 WHERE txn_id=$1",[item.txn_id,"lab-credit-"+item.request_id]);
      }
      await audit(c,item.txn_id,"lab",item.cancelled_at?"esim_supplier_credit":"esim_cancelled",{requestId:item.request_id});
      count++;
    });
  }
  return count;
}
