import { NextRequest } from "next/server";
import { POST as signup } from "@/app/api/auth/signup/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as reset } from "@/app/api/auth/recover/route";
import { emailSender } from "@/lib/email";
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { query } from "@/lib/db";
import { checkVelocityLimits } from "@/lib/limits/checkLimits";
import { signUpWithPassword, verifyPasswordLogin } from "./password";
import { requestEmailOtp,verifyEmailOtp } from "./emailOtp";
import { dispatchRecoveryNotice,recover } from "./recovery";
import { legalVersion } from "./intake";

const jar=new Map<string,string>();
let portal="personal";
vi.mock("next/headers",()=>({
 headers:()=>({get:()=>portal}),
 cookies:()=>({set:(name:string,value:string)=>jar.set(name,value),get:(name:string)=>({value:jar.get(name)}),delete:(name:string)=>jar.delete(name)})
}));
vi.mock("@/lib/promotions/promotionsService",()=>({grantSignupPromos:vi.fn(async()=>{})}));
vi.mock("@/lib/email",()=>({emailSender:{
  sendOtp:vi.fn(async()=>({vendorRef:"synthetic"})),
  send:vi.fn(async()=>{throw new Error("synthetic outage");})
}}));

describe.skipIf(!process.env.DATABASE_URL)("personal access",()=>{
  const intake = {residence:"NG",intendedUse:"payments",adult:true,agreed:true,
    marketing:false,termsVersion:legalVersion,privacyVersion:legalVersion};
  const address = ()=>randomUUID()+"@example.invalid";
  const post=(body:object)=>new NextRequest("https://fixture.invalid/api/auth",{method:"POST",body:JSON.stringify(body)});
  it("denies new registration and recovery outside simulation",async()=>{
    vi.stubEnv("APP_ENV","production");
    try {
      expect((await signup(post({intake}))).status).toBe(503);
      expect((await reset(post({action:"request",email:address()}))).status).toBe(503);
    } finally {vi.unstubAllEnvs();}
  });
  it("requires a fresh login code after verified registration",async()=>{
    vi.stubEnv("SESSION_SECRET",randomUUID());
    try {
      const email=address(),password=randomUUID();
      const {code}=await requestEmailOtp(email);
      const response=await signup(post({email,password,code,fullName:"Fixture",intake}));
      expect(response.status).toBe(200);
      expect((await response.json()).key).toHaveLength(40);
      const sessions=async()=>Number((await query("SELECT count(*) FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.email=$1",[email])).rows[0].count);
      expect(await sessions()).toBe(1);
      expect((await login(post({email,password}))).status).toBe(202);
      expect(await sessions()).toBe(1);
      const challenge=vi.mocked(emailSender.sendOtp).mock.calls.at(-1)?.[1];
      expect((await login(post({email,password,code:challenge}))).status).toBe(200);
      expect((await login(post({email,password,code:challenge}))).status).toBe(401);
      expect(await sessions()).toBe(2);
    } finally {vi.unstubAllEnvs();}
  });
  it("keeps both products isolated through registration, sign in and sign out",async()=>{
    const {getSessionUserId,clearSession}=await import("./session");
    const {newOrdersAllowed}=await import("@/lib/security/programmes");
    vi.stubEnv("SESSION_SECRET",randomUUID());
    vi.stubEnv("VERCEL_ENV","production");
    vi.stubEnv("RESEND_API_KEY","fixture");
    vi.stubEnv("RESEND_FROM","test@example.invalid");
    try {
      expect(newOrdersAllowed()).toBe(false);
      const email=address(),password=randomUUID(),other=address();
      const work={product:"business",email,password,fullName:"Company owner",intake};
      const {code}=await requestEmailOtp(email,"business_signup");
      expect((await signup(post({...work,product:"personal",code}))).status).toBe(401);
      expect((await signup(post({...work,code}))).status).toBe(200);
      const personal={email:other,password,fullName:"Personal user",intake};
      expect((await signup(post({...personal,code:(await requestEmailOtp(other)).code}))).status).toBe(200);
      const person=await getSessionUserId();
      expect(person).toBeTruthy();
      portal="business";
      const owner=await getSessionUserId();
      expect(owner).toBeTruthy();
      expect(owner).not.toBe(person);
      expect((await login(post({email,password}))).status).toBe(401);
      expect((await login(post({...personal,product:"business"}))).status).toBe(401);
      await clearSession();
      expect(await getSessionUserId()).toBeNull();
      jar.set("ravion_business_session",jar.get("raviion_session")!);
      expect(await getSessionUserId()).toBeNull();
      expect((await login(post(work))).status).toBe(202);
      const challenge=vi.mocked(emailSender.sendOtp).mock.calls.at(-1)?.[1];
      expect((await login(post({...work,code:challenge}))).status).toBe(200);
      expect(await getSessionUserId()).toBe(owner);
      portal="personal";
      expect(await getSessionUserId()).toBe(person);
      expect(newOrdersAllowed()).toBe(false);
    }finally{jar.clear();portal="personal";vi.unstubAllEnvs();}
  });
  it("never restores older codes and accepts one concurrent attempt",async()=>{
    const email=address();
    const old=await requestEmailOtp(email);
    const current=await requestEmailOtp(email);
    expect(await verifyEmailOtp(email,current.code,"login_email")).toBe(false);
    const results=await Promise.all([1,2].map(()=>verifyEmailOtp(email,current.code)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await verifyEmailOtp(email,old.code)).toBe(false);
  });
  it("blocks expired and exhausted codes",async()=>{
    const email=address();
    const {code}=await requestEmailOtp(email,"recover");
    for(let i=0;i<5;i++) expect(await verifyEmailOtp(email,"invalid","recover")).toBe(false);
    expect(await verifyEmailOtp(email,code,"recover")).toBe(false);
    const next=await requestEmailOtp(email,"recover");
    await query("UPDATE otp_codes SET expires_at=now() WHERE email=$1",[email]);
    expect(await verifyEmailOtp(email,next.code,"recover")).toBe(false);
  });
  it("rejects unsupported signup, preserves consent and denies unverified spend",async()=>{
    const email=address();
    await expect(signUpWithPassword("Fixture",email,randomUUID(),{...intake,residence:"GB"})).rejects.toThrow();
    expect((await query("SELECT id FROM users WHERE email=$1",[email])).rowCount).toBe(0);
    const {userId}=await signUpWithPassword("Fixture",email,randomUUID(),intake);
    const row=(await query("SELECT * FROM personal_access WHERE user_id=$1",[userId])).rows[0];
    expect(row).toMatchObject({marketing_opt_in:false,terms_version:legalVersion,residence:"NG"});
    await expect(checkVelocityLimits(userId,1,"NGN")).rejects.toThrow("Verification required");
  });
  it("keeps Business password reset and help codes separate from Personal recovery",async()=>{
    vi.stubEnv("SESSION_SECRET",randomUUID());
    try {
    const email=address(),password=randomUUID(),replacement=randomUUID();
    const {key}=await signUpWithPassword("Business fixture",email,password,intake,null,"business");
    const body={email,product:"business"};
    expect((await reset(post({...body,action:"request"}))).status).toBe(200);
    const code=vi.mocked(emailSender.sendOtp).mock.calls.at(-1)![1];
    expect(await verifyEmailOtp(email,code,"recover")).toBe(false);
    expect(await verifyEmailOtp(email,code,"business_assisted_recovery")).toBe(false);
    expect((await reset(post({...body,action:"reset",key,password:replacement,code}))).status).toBe(200);
    expect(await verifyEmailOtp(email,code,"business_recover")).toBe(false);
    expect((await reset(post({...body,action:"help_code"}))).status).toBe(429);
    const helper=address();
    await signUpWithPassword("Help fixture",helper,password,intake,null,"business");
    expect((await reset(post({...body,email:helper,action:"help_code"}))).status).toBe(200);
    const help=vi.mocked(emailSender.sendOtp).mock.calls.at(-1)![1];
    expect(await verifyEmailOtp(helper,help,"assisted_recovery")).toBe(false);
    expect(await verifyEmailOtp(helper,help,"business_assisted_recovery")).toBe(true);
    } finally {vi.unstubAllEnvs();}
  });
  it("requires both proofs, revokes sessions, rotates keys, holds payouts and retains failed notices",async()=>{
    const email=address(), first=randomUUID(), next=randomUUID();
    const {userId,key}=await signUpWithPassword("Fixture",email,first,intake);
    await query("INSERT INTO sessions(user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '1 day')",[userId,randomUUID()]);
    const wrong=await requestEmailOtp(email,"recover");
    expect(await recover(email,wrong.code,"0".repeat(40),next)).toBeNull();
    expect((await query("SELECT id FROM sessions WHERE user_id=$1",[userId])).rowCount).toBe(1);
    const {code}=await requestEmailOtp(email,"recover");
    const results=await Promise.all([1,2].map(()=>recover(email,code,key,next)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(results.find(Boolean)).not.toBe(key);
    expect((await query("SELECT id FROM sessions WHERE user_id=$1",[userId])).rowCount).toBe(0);
    expect((await query("SELECT 1 FROM personal_access WHERE user_id=$1 AND payout_hold_until>now()",[userId])).rowCount).toBe(1);
    expect((await query("SELECT 1 FROM recovery_notifications WHERE user_id=$1 AND sent_at IS NULL",[userId])).rowCount).toBe(1);
    const notice=(await query("SELECT id FROM recovery_notifications WHERE user_id=$1",[userId])).rows[0];
    expect(await dispatchRecoveryNotice(notice.id)).toBe(false);
    await query("UPDATE recovery_notifications SET next_attempt_at=now() WHERE id=$1",[notice.id]);
    vi.mocked(emailSender.send).mockResolvedValueOnce({vendorRef:"fixture"});
    expect(await dispatchRecoveryNotice()).toBe(true);
    expect((await query("SELECT 1 FROM recovery_notifications WHERE id=$1 AND sent_at IS NOT NULL",[notice.id])).rowCount).toBe(1);
    await expect(verifyPasswordLogin(email,first)).rejects.toThrow();
    expect((await verifyPasswordLogin(email,next)).userId).toBe(userId);
    const retry=await requestEmailOtp(email,"recover");
    expect(await recover(email,retry.code,key,first)).toBeNull();
  });
});
