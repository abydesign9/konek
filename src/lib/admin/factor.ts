import { matchingCounter } from "./counter";
export { matchingCounter };
import { decryptPii } from "@/lib/crypto/pii";
import { withTransaction } from "@/lib/db";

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
