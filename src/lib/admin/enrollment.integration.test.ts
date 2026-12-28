import {createHmac, randomBytes, randomUUID} from "node:crypto";
import bcrypt from "bcryptjs";
import {NextRequest} from "next/server";
import {beforeAll, describe, expect, it, vi} from "vitest";
import {query} from "@/lib/db";
import {POST} from "@/app/api/admin/enroll/route";

const {mail,publish}=vi.hoisted(()=>({mail:vi.fn(),publish:vi.fn()}));
vi.mock("next/headers",()=>({cookies:()=>({set:publish})}));

function fixtureCode(secret:string){
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits=[...secret].map(char=>alphabet.indexOf(char).toString(2).padStart(5,"0")).join("");
  const seed=Buffer.from(bits.match(/.{8}/g)!.map(byte=>parseInt(byte,2)));
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const digest=createHmac("sha1",seed).update(counter).digest();
  return ((digest.readUInt32BE(digest[digest.length-1]&15)&0x7fffffff)%1000000).toString().padStart(6,"0");
}
vi.mock("@/lib/email",()=>({emailSender:{send:mail}}));

describe.skipIf(!process.env.DATABASE_URL)("staff first enrollment",()=>{
  const email=randomUUID()+"@example.invalid",password=randomUUID(),admin=randomUUID();
  const start={action:"start",email,password};
  const post=(body:object,cookie="")=>POST(new NextRequest("https://example.invalid/api/admin/enroll",{
    method:"POST",headers:{cookie,"x-real-ip":admin},body:JSON.stringify(body)
  }));
  beforeAll(async()=>{
    const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok");
    if(!db.ok)throw Error("Synthetic lab required");
    vi.stubEnv("ADMIN_SECRET",randomUUID());
    vi.stubEnv("PII_MASTER_KEY",randomBytes(32).toString("base64"));
    await query("INSERT INTO users(email,full_name,password_hash,referral_code) VALUES ($1,'Test staff',$2,$3)",[email,await bcrypt.hash(password,4),admin.slice(0,8)]);
    await query("INSERT INTO admin_users(id,email,role) VALUES ($1,$2,'support')",[admin,email]);
  });
  it("requires a valid password before sending an email",async()=>{
    expect((await post({...start,password:"invalid"})).status).toBe(401);
    expect(mail).not.toHaveBeenCalled();
  });
  it("requires a super-admin grant before requesting operator approval",async()=>{
    expect((await post({...start,method:"operator"})).status).toBe(401);
    expect(mail).not.toHaveBeenCalled();
  });
  it("requires independent approval, binds it to one browser and consumes it once",async()=>{
    const address=randomUUID()+"@example.invalid";
    const staff=randomUUID();
    await query("INSERT INTO users(email,full_name,password_hash,referral_code) VALUES ($1,'Test operator',$2,$3)",[address,await bcrypt.hash(password,4),staff.slice(0,8)]);
    await query("INSERT INTO admin_users(id,email,role) VALUES ($1,$2,'super_admin')",[staff,address]);
    const request={...start,email:address,method:"operator"};
    const response=await post(request);
    const {step,statement}=await response.json();
    expect(step).toBe("operator");
    expect(mail).not.toHaveBeenCalled();
    const cookie=response.headers.get("set-cookie")!.split(";")[0];
    const check={action:"operator"};
    expect((await post(check,cookie)).status).toBe(403);
    const {rows:[pending]}=await query("SELECT id FROM otp_codes WHERE purpose='staff_enrollment_pending' AND email=$1",[address]);
    expect(statement).toContain(pending.id);
    await query("UPDATE otp_codes SET purpose='staff_enrollment_approved' WHERE id=$1",[pending.id]);
    expect((await post(check)).status).toBe(409);
    expect(await (await post(check,cookie)).json()).toMatchObject({step:"scan"});
    expect((await post(check,cookie)).status).toBe(409);
    const again=await post(request);
    const next=again.headers.get("set-cookie")!.split(";")[0];
    await query("UPDATE otp_codes SET expires_at=now()-interval '1 minute' WHERE email=$1 AND purpose='staff_enrollment_pending'",[address]);
    expect((await post(check,next)).status).toBe(409);
    expect((await post({action:"scan",code:"123456"},next)).status).toBe(409);
    await post({action:"cancel"},next);
    expect((await post(check,next)).status).toBe(409);
    expect((await query("SELECT 1 FROM admin_factors WHERE admin_id=$1",[staff])).rowCount).toBe(0);
  });
  it("binds the code to a browser, consumes it once and checks the grant again before saving",async()=>{
    const response=await post(start);
    expect(await response.json()).toEqual({step:"email"});
    const cookie=response.headers.get("set-cookie")!.split(";")[0];
    const code=mail.mock.calls[0][3].match(/\d{6}/)[0];
    const check={action:"email",code};
    expect((await post(check)).status).toBe(409);
    const qr=await post(check,cookie);
    expect(await qr.json()).toMatchObject({step:"scan",qr:expect.stringMatching(/^data:image\/png/)});
    expect((await post(check,cookie)).status).toBe(409);
    await query("UPDATE admin_users SET active=false WHERE id=$1",[admin]);
    expect((await post({action:"scan",code:"123456"},qr.headers.get("set-cookie")!.split(";")[0])).status).toBe(409);
    expect((await query("SELECT 1 FROM admin_factors WHERE admin_id=$1",[admin])).rowCount).toBe(0);
    expect((await query("SELECT 1 FROM admin_sessions WHERE admin_id=$1",[admin])).rowCount).toBe(0);
  });
  it("revokes every previous staff session when approved operator enrolment completes",async()=>{
    const address=randomUUID()+"@example.invalid",staff=randomUUID(),user=randomUUID(),other=randomUUID();
    await query("INSERT INTO users(id,email,full_name,password_hash,referral_code) VALUES($1,$2,'Test recovery',$3,$4)",
      [user,address,await bcrypt.hash(password,4),user.slice(0,8)]);
    await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'super_admin')",[staff,address]);
    for(let n=0;n<3;n++)await query("INSERT INTO admin_sessions(id,admin_id,user_id,expires_at) VALUES(gen_random_uuid(),$1,$2,now()+interval '1 hour')",[staff,user]);
    const response=await POST(new NextRequest("https://example.invalid/api/admin/enroll",{method:"POST",headers:{"x-real-ip":other},
      body:JSON.stringify({...start,email:address,method:"operator"})}));
    expect(await response.json()).toMatchObject({step:"operator"});
    await query("UPDATE otp_codes SET purpose='staff_enrollment_approved' WHERE email=$1 AND purpose='staff_enrollment_pending'",[address]);
    const qr=await post({action:"operator"},response.headers.get("set-cookie")!.split(";")[0]);
    const {step,secret}=await qr.json();
    expect(step).toBe("scan");
    const cookie=qr.headers.get("set-cookie")!.split(";")[0],code=fixtureCode(secret);
    expect((await post({action:"scan",code},cookie)).status).toBe(200);
    expect((await post({action:"scan",code},cookie)).status).toBe(409);
    const {rows:[sessions]}=await query(`SELECT count(*) FILTER(WHERE revoked_at IS NOT NULL)::int AS revoked,
      count(*) FILTER(WHERE revoked_at IS NULL AND factor_id IS NOT NULL)::int AS current
      FROM admin_sessions WHERE admin_id=$1`,[staff]);
    expect(sessions).toEqual({revoked:3,current:1});
    expect(publish).toHaveBeenCalled();
  });

it("recovers a verified staff account, revokes both sessions and requires fresh pairing",async()=>{
 const {reviewFactor}=await import("./recoverFactor");
 const {sealStaff}=await import("@/lib/crypto/pii");
 const staff=randomUUID(),reviewer=randomUUID(),password=randomUUID(),email=staff+"@example.invalid";
 const post=(body:object,cookie="")=>POST(new NextRequest("https://example.invalid/api/admin/enroll",{method:"POST",headers:{cookie,"x-real-ip":staff},body:JSON.stringify(body)}));
 for(const id of [staff,reviewer]){
  const address=id+"@example.invalid";
  await query("INSERT INTO users(id,email,full_name,password_hash,referral_code) VALUES($1,$2,'Test recovery',$3,$4)",[id,address,await bcrypt.hash(password,4),id.slice(0,8)]);
  await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'super_admin')",[id,address]);
  const envelope=sealStaff(Buffer.alloc(20).toString("base64"),"staff-factor:"+id);
  await query("INSERT INTO admin_factors(admin_id,seed_envelope) VALUES($1,$2)",[id,envelope]);
 }
 await query("INSERT INTO admin_sessions(id,admin_id,user_id,factor_id,expires_at) SELECT gen_random_uuid(),$1,$1,f.id,now()+interval '1 hour' FROM admin_factors f,generate_series(1,2) WHERE f.admin_id=$1",[staff]);
 const start=await post({action:"start",email,password,method:"recovery"});
 const cookie=start.headers.get("set-cookie")!.split(";")[0];
 const {statement:id}=await start.json();
 expect((await post({action:"operator"},cookie)).status).toBe(403);
 const code=fixtureCode("A".repeat(32));
 expect(await reviewFactor(staff,id,email,"SR-16",code)).toBe(false);
 expect(await reviewFactor(reviewer,id,email,"SR-16",code)).toBe(true);
 expect(await reviewFactor(reviewer,id,email,"SR-16",code)).toBe(false);
 expect((await query("SELECT 1 FROM admin_sessions WHERE admin_id=$1 AND revoked_at IS NOT NULL",[staff])).rowCount).toBe(2);
 expect((await query("SELECT 1 FROM admin_factors WHERE admin_id=$1 AND disabled_at IS NOT NULL",[staff])).rowCount).toBe(1);
 const qr=await post({action:"operator"},cookie);
 const {secret}=await qr.json();
 const scan=qr.headers.get("set-cookie")!.split(";")[0];
 expect((await post({action:"scan",code:fixtureCode(secret)},scan)).status).toBe(200);
 expect((await post({action:"scan",code:fixtureCode(secret)},scan)).status).toBe(409);
 expect((await query("SELECT 1 FROM admin_sessions WHERE admin_id=$1 AND revoked_at IS NULL",[staff])).rowCount).toBe(1);
 expect((await query("SELECT 1 FROM audit_log WHERE entity_id=$1 AND action='staff_factor_recovery_verified'",[staff])).rowCount).toBe(1);
});
});
