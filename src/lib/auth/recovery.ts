import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { query, withTransaction } from "@/lib/db";
import { emailSender } from "@/lib/email";
import { requireSimulation } from "@/lib/security/programmes";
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
    const notice = await client.query("INSERT INTO recovery_notifications(user_id) VALUES ($1) RETURNING id", [id]);
    return notice.rows[0].id;
  });
  if (!notice) return null;
  const message = "Your password was reset. Previous sessions ended and new payouts are paused for 24 hours. Contact support immediately if you did not request this.";
  try {
    await emailSender.send(email, "Account recovery", "<p>"+message+"</p>", message);
    await query("UPDATE recovery_notifications SET sent_at=now() WHERE id=$1", [notice]);
  } catch {
    // Preserve the pending notice. Never repeat the reset on a delivery failure.
  }
  return replacement.key;
}
