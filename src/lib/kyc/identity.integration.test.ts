import { POST as approve } from "@/app/api/admin/kyc/[id]/approve/route";
import { POST as reject } from "@/app/api/admin/kyc/[id]/reject/route";
import { POST as submit } from "@/app/api/kyc/submit/route";
import { POST as identify } from "@/app/api/kyc/identity/route";
import { POST as liveness } from "@/app/api/kyc/liveness/route";
import { getMethodAdapter } from "@/vendors/kyc/methodAdapters";
import { NextRequest } from "next/server";
import { GET as statement } from "@/app/api/wallet/statement/route";
import { GET as support } from "@/app/api/support/route";
import { getKycStatus } from "./kycService";
import { startRenewal,renewalConsent } from "./renewal";
import { checkVelocityLimits } from "@/lib/limits/checkLimits";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { query } from "@/lib/db";
import { applyKycWebhookResult, verifyMethod } from "./verificationService";
import { getUserTier } from "./tiers";

let sessionUser:string;
vi.mock("@/lib/admin/session",()=>({getAdminSession:async()=>({role:"fixture",email:"review@example.invalid"})}));
vi.mock("@/lib/admin/permissions",()=>({assertPermission:async()=>{},ForbiddenError:class extends Error{}}));
vi.mock("@/lib/auth/session",()=>({businessRequest:async()=>false, getSessionUserId:async()=>sessionUser}));

async function fixture() {
  const id = randomUUID();
  await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Identity fixture',$3)",
    [id,id+"@example.invalid",id.slice(0,8)]);
  return id;
}

describe.skipIf(!process.env.DATABASE_URL)("identity decisions",()=>{
  beforeEach(()=>{vi.stubEnv("PII_MASTER_KEY",Buffer.alloc(32,13).toString("base64"));});
  afterEach(()=>{vi.unstubAllEnvs();});
  it("keeps a decline across provider and method changes",async()=>{
    const userId=await fixture();
    await applyKycWebhookResult({userId,method:"bvn",provider:"fixture_a",decision:"rejected"});
    await expect(verifyMethod({userId,method:"nin",value:"12345678901"})).rejects.toThrow(/review/i);
    expect(await getUserTier(userId)).toBe(0);
  });
  it("expires at read time, preserves support and statements, then requires fresh evidence",async()=>{
    const userId=sessionUser=await fixture();
    await verifyMethod({userId,method:"bvn",value:"12345678901"});
    await verifyMethod({userId,method:"selfie_liveness",imageRef:randomUUID()});
    expect(await getUserTier(userId)).toBe(2);
    await query("UPDATE user_verifications SET expires_at=now() WHERE user_id=$1 AND method='bvn'",[userId]);
    expect(await getKycStatus(userId)).toMatchObject({status:"expired",tier:0,bvnVerified:false,livenessVerified:false});
    await expect(checkVelocityLimits(userId,1,"NGN")).rejects.toThrow("Verification required");
    await expect(verifyMethod({userId,method:"nin",value:"12345678901"})).rejects.toThrow(/renewal/i);
    expect((await statement(new NextRequest("https://fixture.invalid/api/wallet/statement"))).status).toBe(200);
    expect((await support()).status).toBe(200);
    expect(await startRenewal(userId,"stale")).toBe(false);
    const attempts=await Promise.all([1,2].map(()=>startRenewal(userId,renewalConsent)));
    expect(attempts.filter(Boolean)).toHaveLength(1);
    expect(await getKycStatus(userId)).toMatchObject({status:"renewing",tier:0});
    await verifyMethod({userId,method:"nin",value:"12345678901"});
    expect(await getKycStatus(userId)).toMatchObject({status:"verified",tier:1,livenessVerified:false});
    expect((await query("SELECT 1 FROM identity_renewals WHERE user_id=$1 AND previous_tier=2",[userId])).rowCount).toBe(1);
  });
  it("does not let renewal or late callbacks undo a decline",async()=>{
    const userId=await fixture();
    await verifyMethod({userId,method:"nin",value:"12345678901"});
    await query("UPDATE users SET identity_valid_until=now() WHERE id=$1",[userId]);
    expect(await getUserTier(userId)).toBe(0);
    await applyKycWebhookResult({userId,method:"nin",decision:"rejected"});
    expect(await startRenewal(userId,renewalConsent)).toBe(false);
    vi.stubEnv("KYC_WEBHOOK_VERIFIED_INTEGRATION","true");
    await expect(applyKycWebhookResult({userId,method:"nin",decision:"verified"})).rejects.toThrow();
    expect(await getKycStatus(userId)).toMatchObject({tier:0,status:"rejected"});
  });
  it("preserves malformed-input retries and holds duplicate evidence for review",async()=>{
    const userId=await fixture();
    await expect(verifyMethod({userId,method:"bvn",value:"1"})).rejects.toThrow(/format/i);
    await verifyMethod({userId,method:"nin",value:"12345678901"});
    const imageRef=randomUUID();
    const {registerKnownFace}=await import("@/vendors/kyc/methodAdapters");
    registerKnownFace(imageRef,randomUUID());
    await expect(verifyMethod({userId,method:"selfie_liveness",imageRef})).rejects.toThrow();
    expect(await getKycStatus(userId)).toMatchObject({status:"manual_review",tier:0});
    expect(await startRenewal(userId,renewalConsent)).toBe(false);
  });
  const post=(body:object)=>new NextRequest("https://fixture.invalid/api/kyc",{method:"POST",body:JSON.stringify(body)});
  it("requests only a new passport and retains prior evidence without granting a tier",async()=>{
    sessionUser=await fixture();
    await verifyMethod({userId:sessionUser,method:"bvn",value:"12345678901"});
    const id=randomUUID(),old=randomUUID();
    await query(`INSERT INTO kyc_documents(id,user_id,document_type,front_storage_key,front_original_name,front_mime_type,status)
     VALUES($1,$3,'passport','v1','old.png','image/png','superseded'),($2,$3,'passport','v2','blurred.png','image/png','uploaded')`,[old,id,sessionUser]);
    expect((await submit()).status).toBe(200);
    const fix=()=>reject(post({reason:"Upload a clearer photo",decision:"replace"}),{params:Promise.resolve({id})});
    expect((await fix()).status).toBe(200);
    expect((await fix()).status).toBe(409);
    expect((await query("SELECT id FROM notifications WHERE user_id=$1 AND kind='kyc_replacement'",[sessionUser])).rowCount).toBe(1);
    const docs=await import("@/app/api/kyc/documents/route");
    expect((await (await docs.GET()).json()).replacement.document_type).toBe("passport");
    const upload=(type:string)=>{
      const form=new FormData();
      form.append("documentType",type);form.append("front",new File(["%PDF-1.4\n%%EOF"],"sample.pdf",{type:"application/pdf"}));
      return docs.POST(new Request("https://fixture.invalid",{method:"POST",body:form}));
    };
    expect((await upload("national_id")).status).toBe(409);
    expect((await upload("passport")).status).toBe(201);
    expect((await query("SELECT id FROM kyc_documents WHERE user_id=$1 AND status='superseded'",[sessionUser])).rowCount).toBe(2);
    expect((await query("SELECT id FROM kyc_documents WHERE user_id=$1 AND status='pending'",[sessionUser])).rowCount).toBe(1);
    expect(await getUserTier(sessionUser)).toBe(0);
  });
  it("requires versioned consent and server confirmation for liveness",async()=>{
    sessionUser=await fixture();
    const consent={consent:true,version:"identity-check-v1"};
    const body={type:"nin",value:"12345678901"};
    expect((await identify(post(body))).status).toBe(400);
    expect((await liveness(post({...consent,fixture:true}))).status).toBe(409);
    expect((await identify(post({...consent,...body}))).status).toBe(200);
    expect((await liveness(post(consent))).status).toBe(400);
    const result=await liveness(post({...consent,fixture:true}));
    expect(await result.json()).toMatchObject({tier:2,livenessVerified:true,status:"verified"});
    expect((await query("SELECT 1 FROM audit_log WHERE entity_id=$1 AND action='identity_check_consent'",[sessionUser])).rowCount).toBe(3);
  });
  it("discards an in-flight success after a decline",async()=>{
    const userId=await fixture();
    const adapter=getMethodAdapter("mock_dojah")!;
    const delayed=vi.spyOn(adapter,"verify").mockImplementationOnce(async()=>{
      await applyKycWebhookResult({userId,decision:"rejected",method:"nin"});
      return {result:"pass",vendorRef:randomUUID(),raw:{}};
    });
    try {
      await expect(verifyMethod({userId,method:"bvn",value:"12345678901"})).rejects.toThrow(/review/i);
      expect(await getUserTier(userId)).toBe(0);
    } finally {delayed.mockRestore();}
  });
  it.each(["expired","rejected","approved"])("isolates staff document decisions · %s",async outcome=>{
    const userId=sessionUser=await fixture();
    await verifyMethod({userId,method:"bvn",value:"12345678901"});
    const id=randomUUID();
    await query(`INSERT INTO kyc_documents(id,user_id,document_type,front_storage_key,front_original_name,front_mime_type)
       VALUES($1,$2,'passport','synthetic','fixture.png','image/png')`,[id,userId]);
    expect((await submit()).status).toBe(200);
    const params={params:Promise.resolve({id})};
    if (outcome==="expired") {
      await query("UPDATE users SET identity_valid_until=now() WHERE id=$1",[userId]);
      expect((await approve(post({}),params)).status).toBe(409);
      expect(await startRenewal(userId,renewalConsent)).toBe(true);
      expect((await approve(post({}),params)).status).toBe(409);
    } else if (outcome==="rejected") {
      expect((await reject(post({reason:"Synthetic decline"}),params)).status).toBe(200);
      await expect(verifyMethod({userId,method:"nin",value:"12345678901"})).rejects.toThrow(/review/i);
    } else {
      expect((await approve(post({}),params)).status).toBe(200);
      expect((await reject(post({reason:"Stale decision"}),params)).status).toBe(409);
    }
    expect(await getUserTier(userId)).toBe(outcome==="approved"?2:0);
  });
});
