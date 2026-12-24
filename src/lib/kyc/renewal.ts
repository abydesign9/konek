import { withTransaction } from "@/lib/db";
import { requireProgramme } from "@/lib/security/programmes";

export const renewalConsent = "identity-renewal-v1";

export async function startRenewal(userId: string, version: string) {
  requireProgramme();
  if (version !== renewalConsent) return false;
  return withTransaction(async client => {
    const locked = await client.query(
      "SELECT id FROM users WHERE id=$1 AND status='active' FOR UPDATE", [userId]);
    if (!locked.rowCount) return false;
    const snapshot = await client.query(
      `SELECT a.valid_until,u.kyc_tier,u.identity_generation FROM users u JOIN identity_access a ON a.id=u.id
       WHERE u.id=$1 AND (a.kyc_status='expired' OR
         (a.kyc_status='verified' AND a.valid_until IS NULL AND u.identity_generation=0 AND u.kyc_tier>0))`, [userId]);
    const old = snapshot.rows[0];
    if (!old) return false;
    const generation = old.identity_generation + 1;
    await client.query(`INSERT INTO identity_renewals(user_id,generation,consent_version,previous_tier,previous_expiry)
      VALUES($1,$2,$3,$4,$5)`, [userId,generation,version,old.kyc_tier,old.valid_until]);
    await client.query(`UPDATE users SET identity_generation=$2,identity_valid_until=NULL,
      kyc_status='renewing',kyc_tier=0,bvn_verified=false,nin_verified=false,liveness_verified=false,
      updated_at=now() WHERE id=$1`, [userId,generation]);
    await client.query(`UPDATE kyc_documents SET status='superseded',updated_at=now()
      WHERE user_id=$1 AND status IN ('uploaded','pending')`, [userId]);
    await client.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
      VALUES($1,'identity_renewal_started','user',$1,$2)`,[userId,{generation,version}]);
    return true;
  });
}
