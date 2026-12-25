import { randomUUID } from "node:crypto";
import { pauseMarketplace, visiblePlans, checkMarketplace } from "@/lib/security/capabilities";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { query } from "@/lib/db";
import { getUserWalletAccount, getPlatformAccount } from "@/lib/ledger/accounts";
import { getBalance } from "@/lib/ledger/balance";
import { postJournal } from "@/lib/ledger/postJournal";
import { marketplacePurchase, recoverSupplierOrders } from "./purchase";

const providers = vi.hoisted(() => new Map());
vi.mock("@/vendors/registry",()=>({ getAdapterById:(id:string)=>providers.get(id) }));
vi.mock("@/lib/alerts/externalAlert",()=>({ sendExternalAlert:vi.fn(async()=>{}) }));
vi.mock("@/vendors/esim/registry",()=>({ getEsimProvider:()=>undefined }));

describe.skipIf(!process.env.DATABASE_URL)("synthetic supplier orders",()=>{
  const userId=randomUUID(), catalogProductId=randomUUID(), first=randomUUID(), backup=randomUUID();
  const purchase=vi.fn(), lookupOrder=vi.fn(), second=vi.fn();
  const input={ userId,catalogProductId,idempotencyKey:randomUUID() };
  let wallet:string;
  beforeAll(async()=>{
    const isolated=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok");
    if (!isolated.rows[0].ok) throw new Error("Synthetic lab required");
    providers.set(first,{purchase,lookupOrder});
    providers.set(backup,{purchase:second});
    await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Fixture',5,'verified',$3)",
      [userId,userId+"@example.invalid",userId.slice(0,8)]);
    await query("INSERT INTO vendors(id,kind,enabled,healthy,maintenance) VALUES ($1,'vtu',true,true,false),($2,'vtu',true,true,false)",[first,backup]);
    await query(`INSERT INTO catalog_products(id,fingerprint,operator,data_amount,validity,currency,display_price_minor,display_name)
      VALUES ($1,$2,'Fixture',1,7,'NGN',10000,'Synthetic plan')`,[catalogProductId,randomUUID()]);
    await query(`INSERT INTO supplier_products(catalog_product_id,supplier_id,supplier_sku,supplier_cost_minor,currency)
      VALUES ($1,$2,'original',100,'NGN'),($1,$3,'equivalent',200,'NGN')`,[catalogProductId,first,backup]);
    wallet=await getUserWalletAccount(userId,"NGN");
    const gateway=await getPlatformAccount("NGN","gateway");
    await postJournal({ description:"Fixture",journalType:"funding",entries:[
      {accountId:gateway,amountMinor:-50000,currency:"NGN"},{accountId:wallet,amountMinor:50000,currency:"NGN"}] });
  });
  afterAll(async()=>{
    if (!wallet) return;
    await query("UPDATE service_controls SET mode='off',version=version+1,changed_by=NULL WHERE service='esim_marketplace'");
  });
  it("denies an unapproved plan before a hold, then scopes fixtures by customer, amount and provider",async()=>{
    expect((await visiblePlans(userId)).size).toBe(0);
    const {purchaseVtu}=await import("@/lib/purchases/purchaseVtuService");
    await expect(purchaseVtu({userId,serviceType:"esim",network:"na",phone:"na",amountMinor:10000,idempotencyKey:randomUUID()})).rejects.toThrow(/controlled/);
    await expect(marketplacePurchase({...input,idempotencyKey:randomUUID()})).rejects.toThrow(/unavailable/);
    expect(await getBalance(wallet)).toBe(50000);
    expect(purchase).not.toHaveBeenCalled();
    await query("UPDATE service_controls SET mode='internal',version=version+1 WHERE service='esim_marketplace'");
    for(const vendor of [first,backup]) await query(`INSERT INTO marketplace_eligibility(user_id,product_id,supplier_id,cohort,max_ngn_minor,valid_until)
      VALUES ($1,$2,$3,'internal',10000,now()+interval '1 hour')`,[userId,catalogProductId,vendor]);
    expect((await visiblePlans(userId)).has(catalogProductId)).toBe(true);
    await expect(checkMarketplace(userId,catalogProductId,first,10001)).rejects.toThrow();
    await expect(checkMarketplace(randomUUID(),catalogProductId,first,10000)).rejects.toThrow();
    await expect(checkMarketplace(userId,catalogProductId,randomUUID(),10000)).rejects.toThrow();
  });
  it("holds after a lost acknowledgement and applies one late profile without failover",async()=>{
    let committed=false;
    purchase.mockImplementationOnce(async ({reference})=>{
      const row=await query("SELECT 1 FROM purchase_attempts a JOIN reservations r USING(txn_id) WHERE a.instruction_ref=$1 AND a.status='submitted' AND r.status='held'",[reference]);
      committed=row.rowCount===1;
      throw new Error("ack lost");
    });
    const order=await marketplacePurchase(input);
    expect(committed).toBe(true);
    expect(order.status).toBe("pending");
    expect(await getBalance(wallet)).toBe(40000);
    expect((await marketplacePurchase(input)).txnId).toBe(order.txnId);
    const due=()=>query("UPDATE purchase_attempts SET checked_at=now()-interval '10 minutes' WHERE txn_id=$1",[order.txnId]);
    const proof={ reference:order.txnId+":1",supplierId:first,sku:"original",amountMinor:10000,currency:"NGN",status:"delivered",vendorRef:randomUUID(),token:"fixture" };
    await due();
    lookupOrder.mockResolvedValueOnce({...proof,sku:"other"});
    await recoverSupplierOrders();
    expect((await marketplacePurchase(input)).status).toBe("pending");
    await due();
    lookupOrder.mockResolvedValue(proof);
    await Promise.all([recoverSupplierOrders(),recoverSupplierOrders()]);
    expect(lookupOrder).toHaveBeenCalledWith(proof.reference);
    expect((await marketplacePurchase(input)).status).toBe("delivered");
    expect(await getBalance(wallet)).toBe(40000);
    expect((await query("SELECT id FROM esims WHERE txn_id=$1",[order.txnId])).rowCount).toBe(1);
    expect((await query("SELECT id FROM journals WHERE txn_id=$1",[order.txnId])).rowCount).toBe(2);
    expect(purchase).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });
  it("allows equivalent fallback only after explicit non-acceptance",async()=>{
    purchase.mockResolvedValueOnce({status:"failed",notAccepted:true,vendorRef:""});
    second.mockResolvedValueOnce({status:"delivered",vendorRef:randomUUID(),token:"fixture-2"});
    const order=await marketplacePurchase({...input,idempotencyKey:randomUUID()});
    expect(order.status).toBe("delivered");
    expect(second).toHaveBeenCalledTimes(1);
    expect(await getBalance(wallet)).toBe(30000);
  });
  it("refuses a changed quote before dispatch",async()=>{
    await expect(marketplacePurchase({...input,idempotencyKey:randomUUID(),
      quote:{priceMinor:999,currency:"NGN",operator:"Fixture",validity:7,dataAmount:1}})).rejects.toThrow("Product not available");
    expect(await getBalance(wallet)).toBe(30000);
  });
  it("holds a generic failure until matched evidence proves non-acceptance",async()=>{
    const request={...input,idempotencyKey:randomUUID()};
    purchase.mockResolvedValueOnce({status:"failed",vendorRef:""});
    const before=await getBalance(wallet);
    const fallbackCount=second.mock.calls.length;
    const order=await marketplacePurchase(request);
    expect(order.status).toBe("pending");
    expect(await getBalance(wallet)).toBe(before-10000);
    await query("UPDATE purchase_attempts SET checked_at=now()-interval '10 minutes' WHERE txn_id=$1",[order.txnId]);
    lookupOrder.mockResolvedValue({reference:order.txnId+":1",supplierId:first,sku:"original",currency:"NGN",
      amountMinor:10000,status:"failed",notAccepted:true,vendorRef:""});
    await Promise.all([recoverSupplierOrders(),recoverSupplierOrders()]);
    expect((await marketplacePurchase(request)).status).toBe("failed");
    expect(await getBalance(wallet)).toBe(before);
    expect(second).toHaveBeenCalledTimes(fallbackCount);
    expect((await query("SELECT id FROM journals WHERE txn_id=$1 AND journal_type='release'",[order.txnId])).rowCount).toBe(1);
  });
  it("pauses new sales, preserves history and rejects stale changes or reopening",async()=>{
    const actor=randomUUID();
    const email=actor+"@example.invalid";
    await query("INSERT INTO users(id,email,full_name,referral_code) VALUES ($1,$2,'Fixture',$3)",[actor,email,actor.slice(0,8)]);
    await query("INSERT INTO admin_users(id,email,role) VALUES ($1,$2,'risk')",[actor,email]);
    const version=(await query("SELECT version FROM service_controls WHERE service='esim_marketplace'")).rows[0].version;
    await expect(pauseMarketplace(userId,version,"maintenance")).rejects.toThrow(/permission/);
    await expect(pauseMarketplace(actor,version,"public")).rejects.toThrow();
    await pauseMarketplace(actor,version,"maintenance");
    await expect(pauseMarketplace(actor,version,"emergency")).rejects.toThrow();
    expect((await marketplacePurchase(input)).status).toBe("delivered");
    const before=await getBalance(wallet);
    await expect(marketplacePurchase({...input,idempotencyKey:randomUUID()})).rejects.toThrow(/unavailable/);
    expect(await getBalance(wallet)).toBe(before);
    await pauseMarketplace(actor,version+1,"emergency");
    await expect(pauseMarketplace(actor,version+2,"maintenance")).rejects.toThrow();
    expect((await query("SELECT 1 FROM audit_log WHERE actor=$1 AND action='release_paused'",[actor])).rowCount).toBe(2);
  });
});
