import {withTransaction} from "@/lib/db";
import {openStaff} from "@/lib/crypto/pii";
import {matchingCounter} from "./counter";

// The account holder already verified their password in this specific browser.
// The reviewer never receives the replacement secret or the pairing cookie.
export async function reviewFactor(actor:string,request:string,email:string,evidence:string,code:string){
 if(!/^[a-f0-9-]{36}$/i.test(request)||!/^\d{6}$/.test(code)||!/^[-A-Za-z0-9_/.]{4,80}$/.test(evidence))return false;
 return withTransaction(async db=>{
  const {rows:[reviewer]}=await db.query(`SELECT f.*,u.id AS person FROM admin_users a JOIN users u ON a.email=u.email
    JOIN admin_factors f ON f.admin_id=a.id JOIN admin_role_permissions p ON p.role_name=a.role
    WHERE a.id=$1 AND a.active AND a.role='super_admin' AND p.permission_key='admin_users.manage'
    AND u.status='active' AND f.disabled_at IS NULL FOR UPDATE OF f FOR SHARE OF a,u,p`,[actor]);
  if(!reviewer)return false;
  const step=matchingCounter(Buffer.from(openStaff(reviewer.seed_envelope,"staff-factor:"+actor),"base64"),code,Date.now());
  if(step===null||step<=Number(reviewer.last_counter))return false;
  const {rows:[target]}=await db.query(`SELECT a.id,f.id factor FROM admin_users a JOIN users u ON u.email=a.email
   JOIN admin_factors f ON f.admin_id=a.id WHERE a.email=$1 AND a.active AND u.status='active'
   AND a.id<>$2 AND u.id<>$3 AND (f.disabled_at IS NULL OR f.seed_envelope='{"recovery":true}'::jsonb)
   FOR UPDATE OF a,f FOR SHARE OF u`,[email,actor,reviewer.person]);
  if(!target)return false;
  const updated=await db.query(`UPDATE otp_codes SET purpose='staff_recovery_verified'
    WHERE id::text=$1 AND email=$2 AND purpose='staff_recovery_requested' AND vendor_ref=$3
    AND consumed_at IS NULL AND expires_at>clock_timestamp()`,[request,email,target.factor]);
  if(!updated.rowCount)return false;
  await db.query("UPDATE admin_factors SET last_counter=$2 WHERE admin_id=$1",[actor,step]);
  await db.query(`UPDATE admin_factors SET disabled_at=now(),seed_envelope='{"recovery":true}'::jsonb WHERE admin_id=$1`,[target.id]);
  const revoked=await db.query("UPDATE admin_sessions SET revoked_at=now() WHERE admin_id=$1 AND revoked_at IS NULL",[target.id]);
  await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'staff_factor_recovery_verified','admin_user',$2,$3)",[actor,target.id,{request,evidence,revoked:revoked.rowCount}]);
  return true;
 });
}
