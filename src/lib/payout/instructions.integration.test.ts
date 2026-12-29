import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { query } from "@/lib/db";
import { encryptPii } from "@/lib/crypto/pii";
import { getBusinessWalletAccount, getPlatformAccount, getUserWalletAccount } from "@/lib/ledger/accounts";
import { getBalance } from "@/lib/ledger/balance";
import { postJournal } from "@/lib/ledger/postJournal";
import { requestWithdrawal } from "@/lib/withdrawals/withdrawService";
import { sendVendorTransfer } from "@/lib/business/businessVendorService";
import { IdempotencyConflictError } from "@/lib/idempotency";
import { recoverPayouts } from "./instructions";
import { dispatchAdjustmentNotices } from "./notices";
const push = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<number>>());
vi.mock("@/lib/push/webPush", () => ({ sendPushToUser: push }));
import { reconcileAdjustments } from "./adjustments";
import type { AdjustmentEvidence, PayoutLookup, PayoutResult } from "./provider";

const provider = vi.hoisted(() => ({
  id: "test_payout",
  lookupAdjustment:vi.fn<(reference:string)=>Promise<AdjustmentEvidence|null>>(),
  sendPayout: vi.fn<() => Promise<PayoutResult>>(),
  lookupPayout: vi.fn<(reference: string) => Promise<(PayoutLookup & PayoutResult) | null>>(),
}));
vi.mock("./provider", () => ({ getPayoutProvider: () => provider }));
vi.mock("@/lib/notifications/send", () => ({ sendNotification: vi.fn(async () => {}) }));
vi.mock("@/lib/alerts/externalAlert", () => ({ sendExternalAlert: vi.fn(async () => {}) }));

describe.skipIf(!process.env.DATABASE_URL)("payout recovery on synthetic PostgreSQL", () => {
  const userId = randomUUID();
  const bankAccountId = randomUUID();
  const business = randomUUID();
  const vendor = randomUUID();
  const input = { userId, bankAccountId, amountMinor: 10000, idempotencyKey: randomUUID() };
  let wallet: string;
  let companyWallet: string;

  beforeAll(async () => {
    vi.stubEnv("PII_MASTER_KEY", Buffer.alloc(32, 17).toString("base64"));
    await query(`INSERT INTO users (id,email,full_name,kyc_tier,kyc_status,referral_code)
      VALUES ($1,$2,'Payout fixture',5,'verified',$3)`, [userId, userId + "@example.invalid", userId.slice(0, 8)]);
    await query(`INSERT INTO bank_accounts (id,user_id,bank_code,bank_name,account_name,account_number_encrypted,account_number_last4,verified)
      VALUES ($1,$2,'001','Fixture','Synthetic',$3,'0000',true)`, [bankAccountId,userId,encryptPii("0000000000","bank_account:" + userId)]);
    await query(`INSERT INTO ngn_bank_proofs(bank_id,user_id,generation,provider,bank_code,bank_name,account_name,encrypted,last4,valid_until)
      SELECT id,user_id,0,'test_payout',bank_code,bank_name,account_name,account_number_encrypted,account_number_last4,now()+interval '1 hour'
      FROM bank_accounts WHERE id=$1`,[bankAccountId]);
    await query(`INSERT INTO business_accounts (id,owner_user_id,legal_name,business_type,kyb_status)
      VALUES ($1,$2,'Fixture','sme','verified')`, [business,userId]);
    await query(`INSERT INTO business_vendors (id,business_account_id,created_by,name,bank_code,bank_name,account_name,account_number_encrypted,account_number_last4)
      VALUES ($1,$2,$3,'Supplier','001','Fixture','Synthetic',$4,'0000')`, [vendor,business,userId,encryptPii("0000000000","vendor:" + business)]);
    wallet = await getUserWalletAccount(userId, "NGN");
    companyWallet = await getBusinessWalletAccount(business, "NGN");
    const gateway = await getPlatformAccount("NGN", "gateway");
    await postJournal({ description: "Payout fixture", journalType: "funding", entries: [
      { accountId: gateway, amountMinor: -50000, currency: "NGN" },
      { accountId: wallet, amountMinor: 30000, currency: "NGN" },
      { accountId: companyWallet, amountMinor: 20000, currency: "NGN" },
    ] });
  });
  afterAll(() => { vi.unstubAllEnvs(); });

  async function due(reference: string) {
    await query("UPDATE payout_attempts SET checked_at=now()-interval '10 minutes' WHERE reference=$1", [reference]);
  }

  it("retains a lost acknowledgement, rejects mismatches and reconciles one late success after restart", async () => {
    provider.sendPayout.mockRejectedValueOnce(new Error("acknowledgement lost"));
    const [a,b] = await Promise.all([requestWithdrawal(input),requestWithdrawal(input)]);
    expect(a).toEqual(b);
    await expect(requestWithdrawal({...input,idempotencyKey:randomUUID()})).rejects.toThrow("processing");
    expect(a.status).toBe("pending");
    expect(provider.sendPayout).toHaveBeenCalledTimes(1);
    expect(await getBalance(wallet)).toBe(20000);
    await expect(requestWithdrawal({ ...input, amountMinor: 15000 })).rejects.toThrow(IdempotencyConflictError);
    const response = {
      kind: "withdrawal" as const, reference: a.txnId, provider: provider.id, ownerId: userId,
      destinationId: bankAccountId, currency: "NGN", amountMinor: 10000,
      status: "paid" as const, vendorRef: randomUUID(),
    };
    await due(a.txnId);
    provider.lookupPayout.mockResolvedValueOnce({ ...response, currency: "USD" });
    await recoverPayouts();
    const hold = await query("SELECT state, escalated_at IS NOT NULL AS escalated FROM payout_attempts WHERE reference=$1", [a.txnId]);
    expect(hold.rows[0]).toEqual({ state: "unknown", escalated: true });
    expect(await getBalance(wallet)).toBe(20000);
    vi.resetModules();
    const worker = await import("./instructions");
    await due(a.txnId);
    provider.lookupPayout.mockResolvedValue(response);
    await Promise.all([worker.recoverPayouts(),worker.recoverPayouts()]);
    expect(provider.lookupPayout).toHaveBeenCalledWith(a.txnId);
    expect(await requestWithdrawal(input)).toEqual({ txnId: a.txnId, status: "delivered" });
    expect(provider.sendPayout).toHaveBeenCalledTimes(1);
    expect(await getBalance(wallet)).toBe(20000);
    const journals = await query("SELECT journal_type FROM journals WHERE txn_id=$1 ORDER BY journal_type", [a.txnId]);
    expect(journals.rows.map(j => j.journal_type)).toEqual(["reservation","settlement"]);
  });

  it("blocks revoked, expired and altered ownership evidence before debiting",async()=>{
    const before=await getBalance(wallet);
    for (const change of ["revoked_at=now()","revoked_at=NULL,valid_until=now()","valid_until=now()+interval '1 hour',last4='1234'"]) {
      await query("UPDATE ngn_bank_proofs SET "+change+" WHERE bank_id=$1",[bankAccountId]);
      await expect(requestWithdrawal({...input,idempotencyKey:randomUUID()})).rejects.toThrow("Verify your bank");
    }
    await query("UPDATE ngn_bank_proofs SET last4='0000' WHERE bank_id=$1",[bankAccountId]);
    expect(await getBalance(wallet)).toBe(before);
  });

  it("releases exactly once on a definitive rejection", async () => {
    const before = await getBalance(wallet);
    provider.sendPayout.mockResolvedValueOnce({ status: "failed", vendorRef: randomUUID() });
    const request = { ...input, idempotencyKey: randomUUID() };
    const first = await requestWithdrawal(request);
    expect(first.status).toBe("failed");
    expect(await requestWithdrawal(request)).toEqual(first);
    expect(await getBalance(wallet)).toBe(before);
  });

  it("recovers an independently held business transfer without a second submission", async () => {
    const request = { vendorId: vendor, amountMinor: 10000, idempotencyKey: randomUUID() };
    provider.sendPayout.mockClear().mockRejectedValueOnce(new Error("timeout"));
    const original = await sendVendorTransfer(business,userId,request);
    expect(original.status).toBe("pending");
    expect(await getBalance(companyWallet)).toBe(10000);
    await due(original.transferId);
    provider.lookupPayout.mockResolvedValue({
      kind: "business", provider: provider.id, reference: original.transferId, ownerId: business,
      destinationId: vendor, amountMinor: request.amountMinor, currency: "NGN", status: "paid", vendorRef: randomUUID(),
    });
    await recoverPayouts();
    expect(await sendVendorTransfer(business,userId,request)).toEqual({ ...original, status: "delivered" });
    expect(provider.sendPayout).toHaveBeenCalledTimes(1);
    expect(await getBalance(companyWallet)).toBe(10000);
  });
  it.each([
    ["returned","restart"], ["reversed","retry"], ["returned","exhaustion"],
    ["reversed","revocation"], ["returned","opt-out"],
  ] as const)("reconciles a %s payout once through %s",async (status,scenario)=>{
    push.mockReset();
    const personal=status==="returned";
    const key=randomUUID(),vendorRef=randomUUID();
    const before=await getBalance(personal?wallet:companyWallet);
    provider.sendPayout.mockClear().mockResolvedValueOnce({status:"paid",vendorRef});
    const reference=personal?(await requestWithdrawal({...input,idempotencyKey:key})).txnId:
      (await sendVendorTransfer(business,userId,{vendorId:vendor,amountMinor:10000,idempotencyKey:key})).transferId;
    const proof:AdjustmentEvidence={reference,status,vendorRef,eventRef:randomUUID(),provider:provider.id,
      ownerId:personal?userId:business,kind:personal?"withdrawal":"business",destinationId:personal?bankAccountId:vendor,
      currency:"NGN",amountMinor:10000};
    await due(reference);
    provider.lookupAdjustment.mockImplementation(async ref=>ref===reference?{...proof,ownerId:randomUUID()}:null);
    await reconcileAdjustments();
    expect(await getBalance(personal?wallet:companyWallet)).toBe(before-10000);
    await due(reference);
    provider.lookupAdjustment.mockImplementation(async ref=>ref===reference?proof:null);
    await Promise.all([reconcileAdjustments(),reconcileAdjustments()]);
    expect(await getBalance(personal?wallet:companyWallet)).toBe(before);
    expect((await query("SELECT outcome FROM payout_adjustments WHERE reference=$1",[reference])).rows).toEqual([{outcome:status}]);
    const notice = async () => (await query(`SELECT n.state,n.attempts,n.notification_id,m.sent_at
      FROM adjustment_notices n LEFT JOIN notifications m ON m.id=n.notification_id WHERE reference=$1`,[reference])).rows[0];
    const advance = () => query("UPDATE adjustment_notices SET due_at=now()-interval '1 minute' WHERE reference=$1",[reference]);
    expect(await notice()).toMatchObject({state:"pending",attempts:0});
    push.mockRejectedValueOnce(new Error("fixture outage")).mockResolvedValue(0);
    await Promise.all([dispatchAdjustmentNotices(),dispatchAdjustmentNotices()]);
    expect(push).toHaveBeenCalledTimes(1);
    const first = await notice();
    expect(first).toMatchObject({state:"pending",attempts:1,sent_at:null});
    await dispatchAdjustmentNotices();
    expect(push).toHaveBeenCalledTimes(1);
    if (scenario==="exhaustion") {
      for(let i=0;i<4;i++) { await advance(); await dispatchAdjustmentNotices(); }
      await dispatchAdjustmentNotices();
      expect(await notice()).toMatchObject({state:"review",attempts:5,sent_at:null});
      expect((await query("SELECT 1 FROM financial_reviews WHERE reference=$1 AND reason='adjustment_push_unconfirmed'",[reference])).rowCount).toBe(1);
      expect(push).toHaveBeenCalledTimes(5);
    } else if (scenario==="revocation" || scenario==="opt-out") {
      if (personal) await query("INSERT INTO notification_preferences(user_id,push_enabled) VALUES ($1,false) ON CONFLICT(user_id) DO UPDATE SET push_enabled=false",[userId]);
      else await query("UPDATE business_accounts SET kyb_status='pending' WHERE id=$1",[business]);
      await advance();
      await dispatchAdjustmentNotices();
      expect(await notice()).toMatchObject({state:"suppressed",sent_at:null});
      expect(push).toHaveBeenCalledTimes(1);
    } else {
      if (scenario==="restart") {
        // Simulate a stopped worker after it committed a lease but before acknowledgement.
        await query("UPDATE adjustment_notices SET state='sending',attempts=2 WHERE reference=$1",[reference]);
        await dispatchAdjustmentNotices();
        expect(push).toHaveBeenCalledTimes(1);
      }
      await advance();
      push.mockResolvedValueOnce(1);
      await Promise.all([dispatchAdjustmentNotices(),dispatchAdjustmentNotices()]);
      await dispatchAdjustmentNotices();
      expect(push).toHaveBeenCalledTimes(2);
      expect(push).toHaveBeenLastCalledWith(userId,expect.objectContaining({tag:first.notification_id}));
      expect((await notice()).state).toBe("accepted");
      expect((await notice()).sent_at).toBeTruthy();
    }
    expect((await notice()).notification_id).toBe(first.notification_id);
    expect(await getBalance(personal?wallet:companyWallet)).toBe(before);
    expect((await query("SELECT 1 FROM payout_adjustments WHERE reference=$1",[reference])).rowCount).toBe(1);
    expect(provider.sendPayout).toHaveBeenCalledTimes(1);
  });
  it("settles one of two ₦80,000 debits and collapses twenty ₦5,000 retries",async()=>{
    const safe=await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AND current_setting('listen_addresses')=''");
    expect(safe.rowCount).toBe(1);
    const amount=10_000_000-await getBalance(wallet);
    await postJournal({description:"Synthetic test funding",journalType:"funding",entries:[
      {accountId:await getPlatformAccount("NGN","gateway"),currency:"NGN",amountMinor:-amount},
      {accountId:wallet,currency:"NGN",amountMinor:amount}
    ]});
    const failedJournal=randomUUID();
    await expect(postJournal({description:failedJournal,journalType:"reservation",entries:[
      {accountId:wallet,currency:"NGN",amountMinor:-8_000_000},
      {accountId:randomUUID(),currency:"NGN",amountMinor:8_000_000}
    ]})).rejects.toMatchObject({code:"23503"});
    expect((await query("SELECT 1 FROM journals WHERE description=$1",[failedJournal])).rowCount).toBe(0);
    expect(await getBalance(wallet)).toBe(10_000_000);
    const paid=()=>provider.sendPayout.mockReset().mockResolvedValue({status:"paid",vendorRef:randomUUID()});
    paid();
    const debits=await Promise.allSettled([1,2].map(()=>requestWithdrawal({...input,amountMinor:8_000_000,idempotencyKey:randomUUID()})));
    expect(debits.filter(x=>x.status==="fulfilled"&&x.value.status==="delivered")).toHaveLength(1);
    expect(provider.sendPayout).toHaveBeenCalledTimes(1);
    expect(await getBalance(wallet)).toBe(2_000_000);
    paid();
    const intent={...input,amountMinor:500_000,idempotencyKey:randomUUID()};
    const retries=await Promise.all(Array.from({length:20},()=>requestWithdrawal(intent)));
    expect(new Set(retries.map(r=>r.txnId)).size).toBe(1);
    expect((await requestWithdrawal(intent)).status).toBe("delivered");
    await expect(requestWithdrawal({...intent,amountMinor:600_000})).rejects.toThrow(IdempotencyConflictError);
    expect(provider.sendPayout).toHaveBeenCalledTimes(1);
    expect(await getBalance(wallet)).toBe(1_500_000);
    const journals=await query("SELECT journal_type FROM journals WHERE txn_id=$1 ORDER BY journal_type",[retries[0].txnId]);
    expect(journals.rows.map(r=>r.journal_type)).toEqual(["reservation","settlement"]);
  });
});
