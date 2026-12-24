import { randomUUID } from "node:crypto";
import { afterEach,describe,expect,it,vi } from "vitest";
import { query } from "@/lib/db";
import { openCase,advanceCase,customerCases,caseQueue,CaseConflict } from "./cases";
import { applyKycWebhookResult,verifyMethod } from "./verificationService";
import { getMethodAdapter } from "@/vendors/kyc/methodAdapters";
import { getKycStatus } from "./kycService";
import { startRenewal,renewalConsent } from "./renewal";

async function person(status="none",tier=0) {
  const id=randomUUID();
  await query("INSERT INTO users(id,email,full_name,referral_code,kyc_status,kyc_tier) VALUES($1,$2,'Case fixture',$3,$4,$5)",[id,id+"@example.invalid",id.slice(0,8),status,tier]);
  return id;
}
async function reviewer(user= randomUUID()) {
  const id=randomUUID();
  await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'kyc_reviewer')",[id,user+"@example.invalid"]);
  return id;
}
describe.skipIf(!process.env.DATABASE_URL)("identity review",()=>{
  afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();});
  it("routes a name mismatch for review without granting a tier",async()=>{
    vi.stubEnv("PII_MASTER_KEY",Buffer.alloc(32,14).toString("base64"));
    const userId=await person();
    vi.spyOn(getMethodAdapter("mock_dojah")!,"verify").mockResolvedValueOnce({result:"pass",nameMismatch:true,vendorRef:randomUUID(),raw:{}});
    await expect(verifyMethod({userId,method:"bvn",value:"11111111111"})).rejects.toThrow(/review/);
    expect(await getKycStatus(userId)).toMatchObject({tier:0,status:"manual_review"});
    expect((await customerCases(userId))[0].kind).toBe("mismatch");
  });
  it("binds answers to the owner and requires distinct active reviewers without granting access",async()=>{
    const userId=await person(),a=await reviewer(),b=await reviewer(),self=await reviewer(userId);
    await applyKycWebhookResult({userId,method:"nin",decision:"rejected"});
    const opened=await Promise.all([openCase(userId,"appeal"),openCase(userId,"appeal")]);
    expect(opened.filter(Boolean)).toHaveLength(1);
    const {id}= (await customerCases(userId))[0];
    expect((await caseQueue(self)).some(r=>r.id===id)).toBe(false);
    await expect(advanceCase(self,id,1,"ask","legal_name")).rejects.toThrow(CaseConflict);
    await advanceCase(a,id,1,"ask","legal_name");
    await expect(advanceCase(randomUUID(),id,2,"answer","spelling")).rejects.toThrow(CaseConflict);
    await advanceCase(userId,id,2,"answer","spelling");
    await expect(advanceCase(userId,id,2,"answer","name_changed")).rejects.toThrow(CaseConflict);
    await advanceCase(a,id,3,"propose");
    await expect(advanceCase(a,id,4,"recheck")).rejects.toThrow(CaseConflict);
    await query("UPDATE admin_users SET active=false WHERE id=$1",[b]);
    await expect(advanceCase(b,id,4,"recheck")).rejects.toThrow(CaseConflict);
    await advanceCase(await reviewer(),id,4,"recheck");
    expect(await getKycStatus(userId)).toMatchObject({tier:0,status:"expired"});
    expect(await startRenewal(userId,renewalConsent)).toBe(true);
    expect(await getKycStatus(userId)).toMatchObject({tier:0,status:"renewing"});
  });
  it("never grants access through an assisted recovery case",async()=>{
    const user=await person(),admin=await reviewer();
    await openCase(user,"lost_key");
    const {id}=(await customerCases(user))[0];
    await expect(advanceCase(admin,id,1,"propose")).rejects.toThrow(CaseConflict);
    expect(await advanceCase(admin,id,1,"escalate")).toBe("escalated");
    expect((await query("SELECT 1 FROM sessions WHERE user_id=$1",[user])).rowCount).toBe(0);
  });
  it("allows voluntary renewal of an undated legacy approval once",async()=>{
    const user=await person("verified",2);
    expect(await startRenewal(user,renewalConsent)).toBe(true);
    expect(await startRenewal(user,renewalConsent)).toBe(false);
    expect(await getKycStatus(user)).toMatchObject({tier:0,status:"renewing"});
  });
});
