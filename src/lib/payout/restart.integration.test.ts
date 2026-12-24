import { randomUUID } from "node:crypto";
import { afterAll, expect, it, vi } from "vitest";
import { query } from "@/lib/db";
import { encryptPii } from "@/lib/crypto/pii";
import { getPlatformAccount, getUserWalletAccount } from "@/lib/ledger/accounts";
import { getBalance } from "@/lib/ledger/balance";
import { postJournal } from "@/lib/ledger/postJournal";
import { requestWithdrawal } from "@/lib/withdrawals/withdrawService";
import { recoverPayouts } from "./instructions";
const push = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<number>>());
vi.mock("@/lib/push/webPush", () => ({ sendPushToUser: push }));
import type { AdjustmentEvidence, PayoutLookup, PayoutResult } from "./provider";

const provider = vi.hoisted(() => ({
  id: "test_payout",
  lookupAdjustment:vi.fn<(reference:string)=>Promise<AdjustmentEvidence|null>>(),
  sendPayout: vi.fn<(data:{reference:string;amountMinor:number;currency:string}) => Promise<PayoutResult>>(),
  lookupPayout: vi.fn<(reference: string) => Promise<(PayoutLookup & PayoutResult) | null>>(),
}));
vi.mock("./provider", () => ({ getPayoutProvider: () => provider }));
vi.mock("@/lib/notifications/send", () => ({ sendNotification: vi.fn(async () => {}) }));
vi.mock("@/lib/alerts/externalAlert", () => ({ sendExternalAlert: vi.fn(async () => {}) }));

import {readFileSync, writeFileSync} from "node:fs";
afterAll(() => vi.unstubAllEnvs());

it.skipIf(!process.env.DATABASE_URL)("retrieves the accepted payout with no second submission",async()=>{
  const stage=process.env.KONEK_RESTART_STAGE;
  const file=process.env.KONEK_RESTART_FILE;
  if(stage && (!file || !["accept","recover"].includes(stage) ||
     !process.env.DATABASE_URL?.startsWith("postgresql://konek_fixture@localhost:55473/konek_synthetic?"))) throw Error("Lab only");
  vi.stubEnv("PII_MASTER_KEY", Buffer.alloc(32,17).toString("base64"));
  const fixture={userId:randomUUID(),bankAccountId:randomUUID(),key:randomUUID(),pid:process.pid,
    reference:"",amountMinor:0,currency:"",vendorRef:randomUUID()};
  const report:typeof fixture=stage==="recover"?JSON.parse(readFileSync(file!,"utf8")):fixture;
  const {userId,bankAccountId}=report;
  const input={userId,bankAccountId,amountMinor:10000,idempotencyKey:report.key};
  if(stage!=="recover"){
    await query(`INSERT INTO users (id,email,full_name,kyc_tier,kyc_status,referral_code)
      VALUES ($1,$2,'Payout fixture',5,'verified',$3)`, [userId, userId + "@example.invalid", userId.slice(0, 8)]);
    await query(`INSERT INTO bank_accounts (id,user_id,bank_code,bank_name,account_name,account_number_encrypted,account_number_last4,verified)
      VALUES ($1,$2,'001','Fixture','Synthetic',$3,'0000',true)`, [bankAccountId,userId,encryptPii("0000000000","bank_account:" + userId)]);
    await query(`INSERT INTO ngn_bank_proofs(bank_id,user_id,generation,provider,bank_code,bank_name,account_name,encrypted,last4,valid_until)
      SELECT id,user_id,0,'test_payout',bank_code,bank_name,account_name,account_number_encrypted,account_number_last4,now()+interval '1 hour'
      FROM bank_accounts WHERE id=$1`,[bankAccountId]);
    const wallet=await getUserWalletAccount(userId,"NGN");
    const gateway = await getPlatformAccount("NGN", "gateway");
    await postJournal({ description: "Payout fixture", journalType: "funding", entries: [
      { accountId: gateway, amountMinor: -30000, currency: "NGN" },
      { accountId: wallet, amountMinor: 30000, currency: "NGN" },

    ] });

    provider.sendPayout.mockImplementationOnce(async ({reference,amountMinor,currency})=>{
      Object.assign(report,{reference,amountMinor,currency});
      if(stage==="accept")writeFileSync(file!,JSON.stringify(report),{flag:"wx",mode:0o600});
      throw Error("Acknowledgement lost");
    });
    const pending={txnId:expect.any(String),status:"pending"};
    const results=await Promise.all([requestWithdrawal(input),requestWithdrawal(input)]);
    expect(results).toEqual([pending,pending]);
    expect(results[0].txnId).toBe(report.reference);
    expect(results[1]).toEqual(results[0]);
    expect(provider.sendPayout).toHaveBeenCalledTimes(1);
    expect(await getBalance(wallet)).toBe(20000);
    if(stage==="accept")return;
  } else expect(process.pid).not.toBe(report.pid);
  const {reference,amountMinor,currency,vendorRef}=report;
  provider.lookupPayout.mockImplementation(async ref=>ref===reference?{
    kind:"withdrawal",reference,provider:provider.id,ownerId:userId,destinationId:bankAccountId,
    amountMinor,currency,vendorRef,status:"paid"}:null);
  await query("UPDATE payout_attempts SET checked_at=now()-interval '1 hour' WHERE reference=$1",[reference]);
  await Promise.all([recoverPayouts(),recoverPayouts()]);
  expect(provider.lookupPayout).toHaveBeenCalledWith(reference);
  expect(await requestWithdrawal(input)).toEqual({txnId:reference,status:"delivered"});
  expect(provider.sendPayout).toHaveBeenCalledTimes(stage==="recover"?0:1);
  expect(await getBalance(await getUserWalletAccount(userId,"NGN"))).toBe(20000);
  const rows=await query("SELECT journal_type FROM journals WHERE txn_id=$1 ORDER BY journal_type",[reference]);
  expect(rows.rows.map(r=>r.journal_type)).toEqual(["reservation","settlement"]);
});
