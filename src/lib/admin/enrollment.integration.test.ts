import {randomBytes, randomUUID} from "node:crypto";
import bcrypt from "bcryptjs";
import {NextRequest} from "next/server";
import {beforeAll, describe, expect, it, vi} from "vitest";
import {query} from "@/lib/db";
import {POST} from "@/app/api/admin/enroll/route";

const mail=vi.hoisted(()=>vi.fn());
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
});
