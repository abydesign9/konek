import { createHmac, timingSafeEqual } from "node:crypto";
import { decryptPii } from "@/lib/crypto/pii";
import { withTransaction } from "@/lib/db";

// RFC 6238, SHA-1, six digits, 30 seconds. Only operator-enrolled keys.
export function matchingCounter(seed:Buffer,code:string,time:number) {
  if (seed.length<20 || !/^[0-9]{6}$/.test(code)) return null;
  const current=Math.floor(time/30000);
  for (const step of [current,current-1,current+1]) {
    if (step<0) continue;
    const data=Buffer.alloc(8);
    data.writeBigUInt64BE(BigInt(step));
    const digest=createHmac("sha1",seed).update(data).digest();
    const number=(digest.readUInt32BE(digest[digest.length-1]&15)&0x7fffffff)%1000000;
    if (timingSafeEqual(Buffer.from(String(number).padStart(6,"0")),Buffer.from(code))) return step;
  }
  return null;
}

export async function issueStaffSession(adminId:string,userId:string,code:string,id:string,expires:Date) {
  if (typeof code!=="string" || !/^[0-9]{6}$/.test(code)) return false;
  return withTransaction(async client=>{
    const {rows:[factor]}=await client.query(`SELECT f.* FROM admin_factors f
      JOIN admin_users a ON a.id=f.admin_id AND a.active
      JOIN users u ON u.id=$2 AND lower(u.email)=lower(a.email) AND u.status='active'
      WHERE f.admin_id=$1 AND f.disabled_at IS NULL FOR UPDATE OF f FOR SHARE OF a,u`,[adminId,userId]);
    if (!factor) return false;
    const seed=Buffer.from(decryptPii(factor.seed_envelope,"staff-factor:"+adminId),"base64");
    const step=matchingCounter(seed,code,Date.now());
    if (step===null || step<=Number(factor.last_counter)) return false;
    await client.query("UPDATE admin_factors SET last_counter=$2 WHERE id=$1",[factor.id,step]);
    await client.query("INSERT INTO admin_sessions(id,admin_id,user_id,expires_at,factor_id) VALUES ($1,$2,$3,$4,$5)",
      [id,adminId,userId,expires,factor.id]);
    return true;
  });
}
