import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { query, withTransaction } from "@/lib/db";
import { emailSender } from "@/lib/email";
import { requireSimulation, simulationAllowed } from "@/lib/security/programmes";
import { verifyEmailOtp } from "./emailOtp";

function digest(key: string) {
  return createHash("sha256").update(key).digest("hex");
}
export function recoveryKey() {
  const key = randomBytes(20).toString("hex");
  return { key, hash: digest(key) };
}

export async function recover(email: string, code: string, key: string, password: string) {
  requireSimulation();
  if (!/^[a-f0-9]{40}$/.test(key) || !/^\d{6}$/.test(code) ||
      password.length < 8 || Buffer.byteLength(password) > 72) return null;
  if (!await verifyEmailOtp(email, code, "recover")) return null;
  const replacement = recoveryKey();
  const passwordHash = await bcrypt.hash(password, 10);
  const notice = await withTransaction(async client => {
    const result = await client.query(
      `SELECT u.id FROM users u JOIN personal_access p ON p.user_id=u.id
       WHERE u.status='active' AND u.email=$1 AND p.recovery_hash=$2
       FOR UPDATE OF u,p`, [email, digest(key)]);
    const id = result.rows[0]?.id;
    if (!id) return null;
    await client.query("UPDATE users SET password_hash=$2, updated_at=now() WHERE id=$1", [id,passwordHash]);
    await client.query(`UPDATE personal_access SET recovered_at=now(), recovery_hash=$2,
      payout_hold_until=now()+interval '24 hours' WHERE user_id=$1`, [id,replacement.hash]);
    await client.query("DELETE FROM sessions WHERE user_id=$1", [id]);
    await client.query("UPDATE otp_codes SET consumed_at=now() WHERE email=$1 AND consumed_at IS NULL", [email]);
    await client.query("INSERT INTO audit_log(actor,action,entity,entity_id) VALUES ($1,'account_recovered','user',$1)",[id]);
    await client.query("UPDATE admin_sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL",[id]);
    const notice = await client.query("INSERT INTO recovery_notifications(user_id,contact_hash) VALUES ($1,$2) RETURNING id", [id,digest(email)]);
    return notice.rows[0].id;
  });
  if (!notice) return null;
  await dispatchRecoveryNotice(notice).catch(()=>false);
  return replacement.key;
}

// Claim with a lease. A retry can only notify the original address and cannot reset access.
export async function dispatchRecoveryNotice(id?:string) {
  if (!simulationAllowed()) return false;
  const row=(await query(`WITH due AS (
      SELECT n.id,u.email FROM recovery_notifications n JOIN users u ON u.id=n.user_id
      WHERE n.sent_at IS NULL AND n.contact_hash IS NOT NULL AND n.attempts<5
        AND (($1::uuid IS NULL AND n.next_attempt_at<=now()) OR (n.id=$1 AND n.attempts=0))
      ORDER BY n.created_at LIMIT 1 FOR UPDATE OF n SKIP LOCKED)
    UPDATE recovery_notifications n SET attempts=attempts+1,next_attempt_at=now()+interval '10 minutes'
      FROM due WHERE n.id=due.id RETURNING n.id,n.contact_hash,due.email`,[id??null])).rows[0];
  if (!row?.email || digest(row.email)!==row.contact_hash) return false;
  const message="Your password was reset. Previous sessions ended and new payouts are paused for 24 hours. Contact support immediately if you did not request this.";
  await emailSender.send(row.email,"Account recovery","<p>"+message+"</p>",message);
  await query("UPDATE recovery_notifications SET sent_at=now() WHERE id=$1",[row.id]);
  return true;
}
