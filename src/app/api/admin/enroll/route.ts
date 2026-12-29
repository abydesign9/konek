import {createHmac, randomBytes, randomInt, randomUUID} from "node:crypto";
import QRCode from "qrcode";
import {NextRequest, NextResponse} from "next/server";
import {matchingCounter} from "@/lib/admin/counter";
import {prepareStaffSession} from "@/lib/admin/session";
import {verifyPasswordLogin, InvalidCredentialsError} from "@/lib/auth/password";
import {sealStaff, openStaff, PiiKeyError} from "@/lib/crypto/pii";
import {query, withTransaction} from "@/lib/db";
import {emailSender} from "@/lib/email";
import {checkRateLimit, clientIp, RateLimitExceededError} from "@/lib/rateLimit";

const cookie = "raviion_staff_setup";
const options = {path:"/api/admin/enroll", httpOnly:true, secure:process.env.NODE_ENV==="production", sameSite:"strict" as const};
const context = "staff-first-enrollment-v1";
const emailStage = "staff_enrollment_email";
const waitingStage = "staff_enrollment_pending";
const approvedStage = "staff_enrollment_approved";
const qrStage = "staff_enrollment_qr";
type Challenge = {recovery?:boolean;operator?:boolean; id:string; email:string; admin:string; user:string; role:string; passwordTag:string; seed?:string};

function tag(value:string) {
  const key = process.env.ADMIN_SECRET;
  if (!key) throw Error("Staff signing unavailable");
  return createHmac("sha256",key).update(context+":"+value).digest("hex");
}
function reply(body:object,status=200) {
  return NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}
function pending(body:object,c:Challenge,lifetime:number) {
  const res=reply(body);
  const sealed=Buffer.from(JSON.stringify(sealStaff(JSON.stringify(c),context))).toString("base64url");
  res.cookies.set(cookie,sealed,{...options,maxAge:lifetime});
  return res;
}
function clear(body:object,status=200) {
  const res=reply(body,status);
  res.cookies.set(cookie,"",{...options,maxAge:0});
  return res;
}
const expired=()=>clear({error:"Setup expired or unavailable. Start again. If already enrolled, use Sign in.",restart:true},409);
const denied=()=>reply({error:"Check your staff email and password. Setup is only available before your first enrollment."},401);

async function start(email:string,password:string,operator:boolean,recovery=false) {
  if (!email.includes("@") || email.length>254 || !password || password.length>1024) return denied();
  await checkRateLimit("admin_login:email:"+email,5,900000);
  const {userId,verifiedHash}=await verifyPasswordLogin(email,password);
  // Never bootstrap a grant or replace a disabled factor through enrollment.
  const {rows:[staff]}=await query<{id:string;role:string;factor:string}>(`
    SELECT a.id,a.role,f.id factor FROM admin_users a JOIN users u ON u.email=a.email LEFT JOIN admin_factors f ON f.admin_id=a.id
    WHERE a.email=$1 AND u.id=$2 AND a.active AND u.status='active'
    AND (CASE WHEN $3 THEN f.id IS NOT NULL AND (f.disabled_at IS NULL OR f.seed_envelope='{"recovery":true}'::jsonb) ELSE f.id IS NULL END)`,[email,userId,recovery]);
  if (!staff || (operator && staff.role!=="super_admin")) return denied();
  await checkRateLimit("staff_setup_send:"+staff.id,3,900000);
  const id=randomUUID();
  const c={id,email,recovery,operator:operator||recovery,admin:staff.id,user:userId,role:staff.role,passwordTag:tag(verifiedHash)};
  // A database operator must independently approve this specific password-verified
  // browser. Neither the request ID nor this SQL is a bearer credential.
  const statement=`UPDATE public.otp_codes
SET purpose = '${approvedStage}'
WHERE id = '${id}'
  AND purpose = '${waitingStage}'
  AND consumed_at IS NULL
  AND expires_at > now()
RETURNING email;`;
  const res=pending(recovery?{step:"operator",statement:id}:operator?{step:"operator",statement}:{step:"email"},c,600);
  const code=randomInt(1000000).toString().padStart(6,"0");
  if (!operator&&!recovery) {
    const message="Your Raviion Admin authenticator setup code is "+code+". It expires in 10 minutes. Enter it only on the Raviion Admin sign-in page. If you did not request this, contact your operator immediately.";
    try {
      await emailSender.send(email,"Verify your Raviion Admin authenticator setup","<p>"+message+"</p>",message);
    } catch {
      return reply({error:"Email delivery failed. Super-admins can choose Supabase approval instead."},503);
    }
  }
  await withTransaction(async db=>{
    await db.query("SELECT id FROM admin_users WHERE id=$1 FOR UPDATE",[staff.id]);
    await db.query("UPDATE otp_codes SET consumed_at=now() WHERE email=$1 AND purpose IN ($2,$3,$4,$5,'staff_recovery_requested','staff_recovery_verified') AND consumed_at IS NULL",[email,emailStage,qrStage,waitingStage,approvedStage]);
    await db.query(`INSERT INTO otp_codes(id,email,purpose,code_hash,expires_at,vendor_ref)
      VALUES($1,$2,$3,$4,clock_timestamp()+interval '10 minutes',$5)`,[id,email,recovery?'staff_recovery_requested':operator?waitingStage:emailStage,tag(id+":"+code),recovery?staff.factor:null]);
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id) VALUES($1,$2,'admin_user',$1)",[staff.id,recovery?'staff_recovery_requested':operator?'staff_operator_setup_requested':'staff_enrollment_requested']);
  });
  return res;
}

async function advance(c:Challenge,code:string) {
  const verifyingEmail=!c.seed && !c.operator;
  const result=await withTransaction(async db=>{
    const {rows:[staff]}=await db.query(`SELECT a.id,a.email,a.role,u.password_hash
      FROM admin_users a JOIN users u ON u.email=a.email
      WHERE a.id=$1 AND u.id=$2 AND a.email=$3 AND a.role=$4 AND a.active AND u.status='active'
      AND (CASE WHEN $5 THEN EXISTS (SELECT 1 FROM admin_factors f JOIN otp_codes o ON o.vendor_ref=f.id::text
       WHERE f.admin_id=a.id AND o.id=$6 AND f.disabled_at IS NOT NULL AND f.seed_envelope='{"recovery":true}'::jsonb)
       ELSE NOT EXISTS (SELECT 1 FROM admin_factors f WHERE f.admin_id=a.id) END)
      FOR UPDATE OF a FOR SHARE OF u`,[c.admin,c.user,c.email,c.role,!!c.recovery,c.id]);
    if(c.recovery&&!c.seed&&!staff&&(await db.query("SELECT 1 FROM otp_codes WHERE id=$1 AND purpose='staff_recovery_requested' AND consumed_at IS NULL AND expires_at>now()",[c.id])).rowCount)
      return {res:reply({error:"Waiting for independent identity review."},403)};
    if (!staff?.password_hash || tag(staff.password_hash)!==c.passwordTag) return {res:expired()};
    if (c.operator && !c.seed && !c.recovery) {
      if (staff.role!=="super_admin") return {res:expired()};
      const waiting=await db.query(`SELECT 1 FROM otp_codes WHERE id=$1 AND email=$2 AND purpose=$3
        AND consumed_at IS NULL AND expires_at>clock_timestamp()`,[c.id,c.email,waitingStage]);
      if (waiting.rowCount) return {res:reply({error:"Approval is still pending. Run the statement in your Supabase project, then check again."},403)};
    }
    const {rows:[row]}=await db.query(`UPDATE otp_codes SET attempt_count=attempt_count+1
      WHERE id=$1 AND email=$2 AND purpose=$3 AND consumed_at IS NULL
      AND expires_at>clock_timestamp() AND attempt_count<5 RETURNING attempt_count,code_hash`,
      [c.id,c.email,c.seed?qrStage:c.recovery?"staff_recovery_verified":c.operator?approvedStage:emailStage]);
    if (!row) return {res:expired()};
    const invalid=()=>({res:row.attempt_count>=5?expired():reply({error:verifyingEmail?"Check the latest email code.":"Enter a fresh code from the Raviion entry in your authenticator."},400)});
    if (!c.seed) {
      if (!c.operator && row.code_hash!==tag(c.id+":"+code)) return invalid();
      const seed=randomBytes(20);
      const bits=Array.from(seed,n=>n.toString(2).padStart(8,"0")).join("");
      const secret=bits.match(/.{5}/g)!.map(b=>"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[parseInt(b,2)]).join("");
      const uri="otpauth://totp/Raviion:"+encodeURIComponent(c.email)+"?secret="+secret+"&issuer=Raviion&digits=6&period=30";
      const qr=await QRCode.toDataURL(uri,{width:300,margin:4});
      await db.query(`UPDATE otp_codes SET purpose=$2,code_hash='',attempt_count=0,
        expires_at=clock_timestamp()+interval '5 minutes' WHERE id=$1`,[c.id,qrStage]);
      return {res:pending({step:"scan",qr,secret},{...c,seed:seed.toString("base64")},300)};
    }
    const counter=matchingCounter(Buffer.from(c.seed,"base64"),code,Date.now());
    if (counter===null) return invalid();
    const session=prepareStaffSession(staff);
    const envelope=sealStaff(c.seed,"staff-factor:"+c.admin);
    const {rows:[factor]}=await db.query(c.recovery?`UPDATE admin_factors SET seed_envelope=$2,last_counter=$3,disabled_at=NULL,enrolled_at=now()
      WHERE admin_id=$1 AND disabled_at IS NOT NULL AND seed_envelope='{"recovery":true}'::jsonb RETURNING id`:`INSERT INTO admin_factors(admin_id,seed_envelope,last_counter)
      VALUES($1,$2,$3) ON CONFLICT (admin_id) DO NOTHING RETURNING id`,[c.admin,envelope,counter]);
    if (!factor) return {res:expired()};
    await db.query("UPDATE otp_codes SET consumed_at=now() WHERE id=$1",[c.id]);
    await db.query("UPDATE admin_sessions SET revoked_at=now() WHERE admin_id=$1 AND revoked_at IS NULL",[c.admin]);
    await db.query("INSERT INTO admin_sessions(id,admin_id,user_id,expires_at,factor_id) VALUES($1,$2,$3,$4,$5)",
      [session.id,c.admin,c.user,session.expires,factor.id]);
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id) VALUES($1,'staff_factor_enrolled','admin_user',$1)",[c.admin]);
    return {res:clear({ok:true}),session};
  });
  await result.session?.publish();
  return result.res;
}

export async function POST(req:NextRequest) {
  const body=await req.json().catch(()=>null);
  try {
    await checkRateLimit("staff_setup_ip:"+clientIp(req),30,900000);
    if (body?.action==="start" && typeof body.email==="string" && typeof body.password==="string")
      return await start(body.email.trim().toLowerCase(),body.password,body.method==="operator",body.method==="recovery");
    const token=req.cookies.get(cookie)?.value;
    if (!token) return expired();
    let c:Challenge;
    try {c=JSON.parse(openStaff(JSON.parse(Buffer.from(token,"base64url").toString()),context));}
    catch {return expired();}
    if (body?.action==="cancel") {
      await query("UPDATE otp_codes SET consumed_at=now() WHERE id=$1 AND email=$2 AND consumed_at IS NULL",[c.id,c.email]);
      return clear({ok:true});
    }
    if (body?.action!==(c.seed?"scan":c.operator?"operator":"email")) return expired();
    if (c.operator && !c.seed) return await advance(c,"");
    if (typeof body.code!=="string" || !/^\d{6}$/.test(body.code)) return reply({error:"Enter six digits."},400);
    return await advance(c,body.code);
  } catch (e) {
    if (e instanceof InvalidCredentialsError) return denied();
    if (e instanceof RateLimitExceededError) return reply({error:"Too many attempts. Wait 15 minutes before trying again."},429);
    const ref=randomUUID().slice(0,8);
    const sqlState=e instanceof Error && "code" in e && /^[A-Z0-9]{5}$/.test(String(e.code)) ? String(e.code) : undefined;
    const stage=e instanceof PiiKeyError?"encryption":sqlState?"database":"setup";
    console.error("staff_enrollment_failed",{ref,stage,sqlState,operator:body?.method==="operator"});
    return reply({error:"Staff "+stage+" unavailable. Contact your operator with reference "+ref+"."},503);
  }
}
