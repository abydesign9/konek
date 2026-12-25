import { beforeAll as prepareEvidence, afterAll as clearEvidence } from "vitest";
import { createHmac, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { query } from "@/lib/db";
import { getUserWalletAccount, getPlatformAccount } from "./accounts";
import { getBalance } from "./balance";
import { postJournal } from "./postJournal";
import { closePersonalInflows } from "./settlementClose";
import { reviewRefund } from "./refund";
import { creditFromPayment } from "@/lib/wallet/creditFromPayment";
import { registerMockInflow } from "@/vendors/dollarAccount/mockFincra";
import { creditDollarInflow } from "@/lib/dollarAccount/dollarAccountService";
import { paymentGateway } from "@/lib/payments";

vi.mock("@/lib/notifications/send",()=>({sendNotification:vi.fn(async()=>{})}));
vi.mock("@/lib/promotions/promotionsService",()=>({recordDeposit:vi.fn(async()=>{})}));

describe.skipIf(!process.env.DATABASE_URL)("financial controls on synthetic PostgreSQL",()=>{
  const user=randomUUID(),maker=randomUUID(),checker=randomUUID();
  beforeAll(async()=>{
    for(const id of [user,maker,checker]){
      const email=id+"@example.invalid";
      await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Fixture',5,'verified',$3)",[id,email,id.slice(0,8)]);
      if(id!==user) await query("INSERT INTO admin_users(id,email,role) VALUES ($1,$2,'finance')",[id,email]);
    }
  });
  it("requires enrollment and consumes a staff code once under concurrency",async()=>{
    const {issueStaffSession}=await import("@/lib/admin/factor");
    const {encryptPii}=await import("@/lib/crypto/pii");
    const issue=()=>issueStaffSession(maker,maker,"287082",randomUUID(),new Date(Date.now()+60000));
    expect(await issue()).toBe(false);
    const envelope=encryptPii(Buffer.from("12345678901234567890").toString("base64"),"staff-factor:"+maker);
    await query("INSERT INTO admin_factors(admin_id,seed_envelope) VALUES ($1,$2)",[maker,envelope]);
    const clock=vi.spyOn(Date,"now").mockReturnValue(59000);
    try {
      expect((await Promise.all([issue(),issue()])).filter(Boolean)).toHaveLength(1);
      expect(await issue()).toBe(false);
    } finally {clock.mockRestore();}
  });
  it.each(["GBP","EUR"])("posts a net %s receipt only to the matching wallet",async currency=>{
    const account=randomUUID(), reference=randomUUID();
    await query("INSERT INTO virtual_accounts(user_id,provider,provider_ref,currency,account_number) VALUES ($1,'mock_fincra',$2,$3,'fixture')",[user,account,currency]);
    const start=(await query("SELECT date_trunc('milliseconds',clock_timestamp()) AS t")).rows[0].t;
    const receipt={status:"received" as const,accountProviderRef:account,currency,amountMinor:50000,feeMinor:400,senderName:"Fixture",senderBank:"Fixture"};
    registerMockInflow(reference,receipt);
    await Promise.all([creditDollarInflow(reference),creditDollarInflow(reference)]);
    const wallet=await getUserWalletAccount(user,currency);
    const end=(await query("SELECT clock_timestamp()+interval '1 second' AS t")).rows[0].t;
    const line={reference,currency,gross:50000,fee:400,net:49600,occurredAt:start.getTime()};
    const close=(bank:typeof line[])=>closePersonalInflows("mock_fincra",start,end,[line],bank);
    expect((await close([])).exceptions).toEqual([{reference,reason:"missing_bank"}]);
    expect(await close([line])).toMatchObject({matched:true,closed:false});
    expect(await getBalance(wallet)).toBe(49600);
    expect(await getBalance(await getUserWalletAccount(user,"USD"))).toBe(0);
    for(const retired of [false,true]){
      if(retired) await query("UPDATE virtual_accounts SET status='closed' WHERE provider_ref=$1",[account]);
      const ref=randomUUID();
      registerMockInflow(ref,{...receipt,currency:retired?currency:"USD"});
      await creditDollarInflow(ref);
      expect((await query("SELECT id FROM financial_reviews WHERE reference=$1",[ref])).rowCount).toBe(1);
    }
    expect(await getBalance(wallet)).toBe(49600);
  });
  it("rejects currency substitution even in balanced journals",async()=>{
    const wallet=await getUserWalletAccount(user,"GBP");
    const gateway=await getPlatformAccount("EUR","gateway");
    await expect(postJournal({description:"Fixture",entries:[
      {accountId:wallet,currency:"EUR",amountMinor:1},{accountId:gateway,currency:"EUR",amountMinor:-1}]})).rejects.toThrow(/ledger_account_currency_match/);
  });
  it("matches funding evidence, accepts late success once and cannot downgrade",async()=>{
    const ref=randomUUID(), wallet=await getUserWalletAccount(user,"NGN");
    await query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor,vendor,vendor_ref)
      VALUES ($1,$2,$3,'fund_wallet','pending_vendor','NGN',10000,'paystack',$4)`,[ref,user,randomUUID(),ref]);
    const proof={reference:ref,status:"success" as const,currency:"NGN",amountMinor:10000};
    const verify=vi.spyOn(paymentGateway,"verifyTransaction");
    for (const changed of [{currency:"USD"},{amountMinor:10001},{reference:randomUUID()}]){
      verify.mockResolvedValueOnce({...proof,...changed});
      await creditFromPayment(ref);
      expect(await getBalance(wallet)).toBe(0);
    }
    verify.mockResolvedValueOnce({...proof,status:"failed"});
    await creditFromPayment(ref);
    verify.mockResolvedValue(proof);
    const {receiveWebhook}=await import("@/lib/webhooks/webhookFramework");
    const {paystackHandler}=await import("@/lib/webhooks/registerHandlers");
    const secret=randomUUID(), rawBody=JSON.stringify({event:"charge.success",data:{reference:ref,amount:1,privateField:"synthetic"}});
    const signature=createHmac("sha512",secret).update(rawBody).digest("hex");
    const opts={vendor:"paystack",rawBody,signature,secret,headers:{signature},
      extract:()=>({eventType:"charge.success",reference:ref}),handler:paystackHandler};
    const rejected=await receiveWebhook({...opts,signature:"invalid"});
    expect(rejected.status).toBe("rejected");
    expect(await getBalance(wallet)).toBe(0);
    const events=await Promise.all([receiveWebhook(opts),receiveWebhook(opts)]);
    expect(events.map(e=>e.status)).toEqual(["processed","processed"]);
    const stored=(await query("SELECT raw,headers FROM webhook_events WHERE id=$1",[events[0].eventId])).rows[0];
    expect(stored.raw.encrypted).toBeDefined();
    expect(JSON.stringify(stored)).not.toContain(signature);
    expect(JSON.stringify(stored)).not.toContain("privateField");
    verify.mockResolvedValue({...proof,status:"failed"});
    await creditFromPayment(ref);
    expect(await getBalance(wallet)).toBe(10000);
    expect((await query("SELECT id FROM journals WHERE txn_id=$1",[ref])).rowCount).toBe(1);
    verify.mockRestore();
  });
  it("requires two currently authorized finance staff and one reversal",async()=>{
    const id=randomUUID(), wallet=await getUserWalletAccount(user,"NGN"), target=await getPlatformAccount("NGN","float");
    await query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor) VALUES ($1,$2,$3,'airtime','delivered','NGN',5000)`,[id,user,randomUUID()]);
    const {journalId}=await postJournal({txnId:id,description:"Fixture",journalType:"purchase",entries:[
      {accountId:wallet,currency:"NGN",amountMinor:-5000},{accountId:target,currency:"NGN",amountMinor:5000}]});
    await query("UPDATE transactions SET journal_id=$2 WHERE id=$1",[id,journalId]);
    const request={action:"request",amountMinor:2000,reason:"duplicate",destination:"wallet",evidence:randomUUID()} as const;
    const approval=(caseId:string)=>({action:"approve",caseId} as const);
    await expect(reviewRefund(id,maker,approval(randomUUID()))).rejects.toThrow();
    const first=await reviewRefund(id,maker,request);
    const approve=approval(first.caseId!);
    await expect(reviewRefund(id,maker,approve)).rejects.toThrow(/independent/);
    await query("UPDATE admin_users SET active=false WHERE id=$1",[maker]);
    await expect(reviewRefund(id,checker,approve)).rejects.toThrow(/refunds.issue/);
    expect(await getBalance(wallet)).toBe(5000);
    await query("UPDATE admin_users SET active=true WHERE id=$1",[maker]);
    const results=await Promise.allSettled([reviewRefund(id,checker,approve),reviewRefund(id,checker,approve)]);
    expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
    expect(await getBalance(wallet)).toBe(7000);
    expect(await reviewRefund(id,maker,{action:"inspect"})).toMatchObject({remainingMinor:3000});
    await expect(reviewRefund(id,maker,request)).rejects.toThrow(/duplicate/);
    await expect(reviewRefund(id,maker,{...request,evidence:randomUUID(),amountMinor:3001})).rejects.toThrow(/excessive/);
    const second=await reviewRefund(id,maker,{...request,evidence:randomUUID(),amountMinor:3000});
    await expect(reviewRefund(id,checker,approve)).rejects.toThrow(/stale/);
    await reviewRefund(id,checker,approval(second.caseId!));
    expect(await getBalance(wallet)).toBe(10000);
  });
  it.each(["chargeback","external_refund"] as const)("requires matching %s evidence and never credits twice",async destination=>{
    const id=randomUUID(),wallet=await getUserWalletAccount(user,"NGN"),target=await getPlatformAccount("NGN","float");
    const ref=randomUUID(),evidence=randomUUID();
    await query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor,vendor,vendor_ref)
      VALUES ($1,$2,$3,'airtime','delivered','NGN',100,'fixture',$4)`,[id,user,randomUUID(),ref]);
    const {journalId}=await postJournal({txnId:id,description:"Fixture",journalType:"purchase",entries:[
      {accountId:wallet,currency:"NGN",amountMinor:-100},{accountId:target,currency:"NGN",amountMinor:100}]});
    await query("UPDATE transactions SET journal_id=$2 WHERE id=$1",[id,journalId]);
    const before=await getBalance(wallet);
    const request={action:"request",amountMinor:100,reason:"dispute",destination,evidence} as const;
    await expect(reviewRefund(id,maker,request)).rejects.toThrow(/evidence/);
    await query(`INSERT INTO confirmed_returns(txn_id,provider,provider_ref,event_ref,owner_id,currency,amount_minor,kind)
      VALUES ($1,'fixture',$2,$3,$4,'NGN',100,$5)`,[id,ref,evidence,user,destination]);
    await expect(reviewRefund(id,maker,{...request,destination:"wallet"})).rejects.toThrow(/evidence/);
    await expect(reviewRefund(id,maker,{...request,amountMinor:99})).rejects.toThrow(/evidence/);
    const result=await reviewRefund(id,maker,request);
    const approval={action:"approve",caseId:result.caseId!} as const;
    expect(await reviewRefund(id,checker,approval)).toMatchObject({journalId:null,remainingMinor:0});
    await expect(reviewRefund(id,checker,approval)).rejects.toThrow();
    expect(await getBalance(wallet)).toBe(before);
  });
  it("blocks revoked distribution authority and isolates company spending",async()=>{
    const {createBulkBatch,processBulkBatch}=await import("@/lib/bulk/bulkBatchService");
    const {getBusinessWalletAccount}=await import("./accounts");
    const business=randomUUID();
    await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES ($1,$2,'Fixture','sme','verified')",[business,user]);
    await query("INSERT INTO business_team_members(business_account_id,user_id,role,invited_by) VALUES ($1,$2,'finance',$3)",[business,maker,user]);
    const wallet=await getBusinessWalletAccount(business,"NGN");
    const personal=await getUserWalletAccount(user,"NGN");
    const before=await getBalance(personal);
    await postJournal({journalType:"funding",description:"Fixture",entries:[
      {accountId:await getPlatformAccount("NGN","gateway"),amountMinor:-20000,currency:"NGN"},
      {accountId:wallet,amountMinor:20000,currency:"NGN"}]});
    const items=[{serviceType:"airtime" as const,network:"MTN",phone:"08000000001",amountMinor:10000}];
    await expect(createBulkBatch(business,checker,"Fixture",items)).rejects.toThrow();
    const isolated=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok");
    expect(isolated.rows[0].ok).toBe(true);
    await expect(createBulkBatch(business,maker,"Fixture",items)).rejects.toThrow(/unavailable/);
    await query("UPDATE service_controls SET mode='internal',version=version+1 WHERE service='business_distributions'");
    await query("INSERT INTO distribution_eligibility(business_id,actor_id,cohort,max_ngn_minor,valid_until) VALUES ($1,$2,'internal',10000,now()+interval '1 hour')",[business,maker]);
    await expect(createBulkBatch(business,maker,"Fixture",[...items,...items])).rejects.toThrow(/unavailable/);
    const {batchId}=await createBulkBatch(business,maker,"Fixture",items);
    await query("UPDATE business_team_members SET status='removed' WHERE business_account_id=$1",[business]);
    await expect(processBulkBatch(batchId)).rejects.toThrow();
    expect(await getBalance(wallet)).toBe(20000);
    await query("UPDATE business_team_members SET status='active' WHERE business_account_id=$1",[business]);
    await expect(processBulkBatch(batchId)).rejects.toThrow();
    await expect(createBulkBatch(business,maker,"Fixture",items)).rejects.toThrow(/unavailable/);
    await query("UPDATE distribution_eligibility SET revoked_at=NULL WHERE business_id=$1 AND actor_id=$2",[business,maker]);
    const fresh=await createBulkBatch(business,maker,"Fixture",items);
    await query("UPDATE service_controls SET mode='maintenance' WHERE service='business_distributions'");
    await expect(processBulkBatch(fresh.batchId)).rejects.toThrow(/unavailable/);
    await query("UPDATE service_controls SET mode='internal' WHERE service='business_distributions'");
    const results=await Promise.allSettled([processBulkBatch(fresh.batchId),processBulkBatch(fresh.batchId)]);
    await query("UPDATE service_controls SET mode='off',version=version+1 WHERE service='business_distributions'");
    expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
    expect(await getBalance(wallet)).toBe(10000);
    expect(await getBalance(personal)).toBe(before);
  });
  it("recovers a committed conversion after losing the cached response",async()=>{
    const {convertUsdToNgn}=await import("@/lib/dollarAccount/convertUsdToNgn");
    const usd=await getUserWalletAccount(user,"USD"), key=randomUUID();
    await postJournal({journalType:"funding",description:"Fixture",entries:[
      {accountId:await getPlatformAccount("USD","gateway"),amountMinor:-100,currency:"USD"},
      {accountId:usd,amountMinor:100,currency:"USD"}]});
    const first=await convertUsdToNgn(user,100,key);
    await query("DELETE FROM idempotency_keys WHERE key=$1",["fx_convert:"+user+":"+key]);
    expect(await convertUsdToNgn(user,100,key)).toEqual(first);
    await expect(convertUsdToNgn(user,99,key)).rejects.toThrow(/different request/);
    expect(await getBalance(usd)).toBe(0);
    const {rows}=await query("SELECT currency,sum(amount_minor)::text AS total FROM ledger_entries e JOIN journals j ON j.id=e.journal_id WHERE j.txn_id=$1 GROUP BY currency",[first.txnId]);
    expect(rows).toHaveLength(2);
    expect(rows.every(r=>r.total==="0")).toBe(true);
  });
  it("invalidates an existing admin session on role change",async()=>{
    const session=randomUUID();
    await query("INSERT INTO admin_sessions(id,admin_id,user_id,expires_at) VALUES ($1,$2,$2,now()+interval '1 hour')",[session,checker]);
    await query("UPDATE admin_users SET role='support' WHERE id=$1",[checker]);
    expect((await query("SELECT id FROM admin_sessions WHERE id=$1 AND revoked_at IS NOT NULL",[session])).rowCount).toBe(1);
  });
  it("allows only one of two simultaneous USD 80 holds against USD 100",async()=>{
    const wallet=await getUserWalletAccount(user,"USD");
    const reserve=await getPlatformAccount("USD","reserve");
    expect(await getBalance(wallet)).toBe(0);
    await postJournal({journalType:"funding",description:"Synthetic USD 100",entries:[
      {accountId:await getPlatformAccount("USD","gateway"),amountMinor:-10000,currency:"USD"},
      {accountId:wallet,amountMinor:10000,currency:"USD"}]});
    const hold=()=>postJournal({journalType:"reservation",description:"Synthetic USD 80",entries:[
      {accountId:wallet,amountMinor:-8000,currency:"USD"},{accountId:reserve,amountMinor:8000,currency:"USD"}]});
    const results=await Promise.allSettled([hold(),hold()]);
    expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
    const failed=results.find(r=>r.status==="rejected");
    expect(String(failed?.reason)).toContain("wallet_insufficient_funds");
    expect(await getBalance(wallet)).toBe(2000);
    await postJournal({journalType:"release",description:"Fixture release",entries:[
      {accountId:reserve,amountMinor:-8000,currency:"USD"},{accountId:wallet,amountMinor:8000,currency:"USD"}]});
  });
});

prepareEvidence(()=>{ vi.stubEnv("PII_MASTER_KEY",Buffer.alloc(32,37).toString("base64")); });
clearEvidence(()=>{vi.unstubAllEnvs();});
