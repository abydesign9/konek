import { eligible, type Intake } from "./intake";
import { recoveryKey } from "./recovery";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { query, withTransaction } from "@/lib/db";
import { resolveReferrerId } from "@/lib/auth/users";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export class InvalidEmailError extends Error {
  constructor() {
    super("Enter a valid email address");
    this.name = "InvalidEmailError";
  }
}
export class WeakPasswordError extends Error {
  constructor() {
    super(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    this.name = "WeakPasswordError";
  }
}
export class EmailAlreadyInUseError extends Error {
  constructor() {
    super("An account with that email already exists");
    this.name = "EmailAlreadyInUseError";
  }
}
export class InvalidCredentialsError extends Error {
  constructor() {
    super("Incorrect email or password");
    this.name = "InvalidCredentialsError";
  }
}

// Signup path #2 (alongside phone+OTP, which findOrCreateUserByPhone in
// users.ts still serves — kept for a later "add your phone" step, not
// deleted). This is the primary one now: full name + email + password.
// phone stays NULL until that later step exists; nothing on this path
// requires it.
export async function signUpWithPassword(
  fullName: string,
  email: string,
  password: string,
  intake: Intake,
  referralCode?: string | null,
  product:import("./product").Product="personal"
) {
  if (!eligible(intake)) throw new Error("Registration unavailable");
  const backup = recoveryKey();
  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_RE.test(normalizedEmail)) throw new InvalidEmailError();
  if (password.length < MIN_PASSWORD_LENGTH || Buffer.byteLength(password)>72) throw new WeakPasswordError();

  const { rows: existing } = await query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [normalizedEmail]);
  if (existing[0]) throw new EmailAlreadyInUseError();

  const passwordHash = await bcrypt.hash(password, 10);
  const referredBy = await resolveReferrerId(referralCode);
  const id = crypto.randomUUID();
  const newReferralCode = id.replace(/-/g, "").slice(0, 8).toUpperCase();

  // One transaction so a mid-way failure never leaves an account without its
  // referral_codes row. The pre-check above is a friendly fast path; the real
  // guard against a concurrent duplicate-email signup is the users.email UNIQUE
  // constraint — a 23505 race is translated back into EmailAlreadyInUseError.
  try {
    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO users (id, email, full_name, password_hash, referral_code, referred_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, normalizedEmail, fullName.trim(), passwordHash, newReferralCode, referredBy]
      );
      await client.query("INSERT INTO raviion_personal.portal_accounts(user_id,product) VALUES($1,$2)",[id,product]);
      await client.query(`INSERT INTO personal_access
        (user_id,residence,intended_use,adult_confirmed,terms_version,privacy_version,marketing_opt_in,recovery_hash)
        VALUES ($1,$2,$3,true,$4,$5,$6,$7)`,
        [id,intake.residence,intake.intendedUse,intake.termsVersion,intake.privacyVersion,intake.marketing,backup.hash]);
      await client.query(`INSERT INTO referral_codes (code, user_id) VALUES ($1, $2)`, [newReferralCode, id]);
      if (referredBy && referralCode) {
        await client.query(
          `INSERT INTO referral_conversions (referral_code, referred_user_id) VALUES ($1, $2)`,
          [referralCode.toUpperCase(), id]
        );
      }
    });
  } catch (err) {
    if (err instanceof Error && (err as { code?: string }).code === "23505") {
      throw new EmailAlreadyInUseError();
    }
    throw err;
  }

  return { userId: id, key: backup.key };
}

export async function verifyPasswordLogin(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const { rows } = await query<{ id: string; password_hash: string | null }>(
    `SELECT id, password_hash FROM users WHERE email = $1`,
    [normalizedEmail]
  );
  const user = rows[0];
  // Same error for "no such email" and "wrong password" — don't leak
  // which one it was.
  if (!user || !user.password_hash) throw new InvalidCredentialsError();

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new InvalidCredentialsError();

  return { userId: user.id, verifiedHash: user.password_hash };
}

// Self-service password change. Requires the current password (verified with a
// constant "incorrect credentials" error) and enforces the same length rule as
// signup. OTP is verified by the route before this is called.
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (newPassword.length < MIN_PASSWORD_LENGTH || Buffer.byteLength(newPassword)>72) throw new WeakPasswordError();

  const { rows } = await query<{ password_hash: string | null }>(
    `SELECT password_hash FROM users WHERE id = $1`,
    [userId]
  );
  const hash = rows[0]?.password_hash;
  if (!hash || !(await bcrypt.compare(currentPassword, hash))) {
    throw new InvalidCredentialsError();
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  const changed = await query(`UPDATE users SET password_hash = $2 WHERE id = $1 AND password_hash=$3`, [userId, newHash,hash]);
  if (!changed.rowCount) throw new InvalidCredentialsError();
}
