import crypto from "node:crypto";
import { query } from "@/lib/db";
import { emailSender } from "@/lib/email";

const OTP_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email);
}

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}
function generateCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

// Generates + emails a one-time code, stored hashed. Returns the code so the
// request route can surface it as a demo value when real email delivery isn't
// configured yet (RESEND_API_KEY unset).
export async function requestEmailOtp(
  email: string,
  purpose: EmailOtpPurpose = "signup"
): Promise<{ code: string }> {
  const normalized = email.trim().toLowerCase();
  const code = generateCode();
  const codeHash = hashCode(code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  const { vendorRef } = await emailSender.sendOtp(normalized, code);
  await query(
    `INSERT INTO otp_codes (email, code_hash, purpose, vendor_ref, expires_at) VALUES ($1, $2, $3, $4, $5)`,
    [normalized, codeHash, purpose, vendorRef, expiresAt]
  );
  return { code };
}

export type EmailOtpPurpose = "signup" | "change_pin" | "change_password" | "recover" | "login_email" | "assisted_recovery";

export async function verifyEmailOtp(
  email: string,
  code: string,
  purpose: EmailOtpPurpose = "signup"
): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  // Scope to the purpose so a code emailed for one action (e.g. signup) can't be
  // replayed to authorize another (e.g. changing a PIN).
  // Select the latest issuance even when spent, so earlier codes never revive.
  // PostgreSQL rechecks the predicates after acquiring a concurrent row lock.
  const { rows } = await query(
    `UPDATE otp_codes SET
       attempt_count = attempt_count + 1,
       consumed_at = CASE WHEN code_hash=$3 THEN clock_timestamp() ELSE NULL END
     WHERE id=(SELECT id FROM otp_codes WHERE email=$1 AND purpose=$2
               ORDER BY created_at DESC,id DESC LIMIT 1)
       AND consumed_at IS NULL AND expires_at>clock_timestamp() AND attempt_count<$4
     RETURNING consumed_at IS NOT NULL AS accepted`,
    [normalized,purpose,hashCode(code),MAX_ATTEMPTS]
  );
  return rows[0]?.accepted === true;
}
