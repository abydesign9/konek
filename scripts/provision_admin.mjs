// Local phone/PIN fixture only. This does not enroll or recover staff.
// See docs/HANDOVER.md section 8 for admin sign-in.
import pg from "pg";
import bcrypt from "bcryptjs";

const PHONE = process.env.PROVISION_PHONE ?? "";
const EMAIL = (process.env.PROVISION_EMAIL ?? "").trim().toLowerCase();
const PIN = process.env.PROVISION_SECRET ?? "";
if (!process.env.DATABASE_URL || !["localhost","127.0.0.1","[::1]"].includes(new URL(process.env.DATABASE_URL).hostname)
    || process.env.VERCEL || process.env.NODE_ENV === "production") {
  throw new Error("Local fixture only. For staff enrollment use scripts/admin-factor.mjs.");
}

if (!/^\+\d{7,15}$/.test(PHONE)) throw new Error("PROVISION_PHONE must be E.164");
if (!/^\d{4,6}$/.test(PIN)) throw new Error("PIN must be 4-6 digits");
if (!EMAIL.includes("@")) throw new Error("EMAIL must be a real email address");

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();
try {
  await client.query("BEGIN");

  // ---- Customer (phone-based user) ----
  const pinHash = await bcrypt.hash(PIN, 10);
  const existing = await client.query("SELECT id FROM users WHERE phone = $1", [PHONE]);
  let userId;
  if (existing.rows[0]) {
    userId = existing.rows[0].id;
    await client.query(
      `UPDATE users SET pin_hash = $2, kyc_tier = GREATEST(kyc_tier, 2), kyc_status = 'verified',
                        bvn_verified = true, liveness_verified = true, updated_at = now()
       WHERE id = $1`,
      [userId, pinHash]
    );
  } else {
    const code = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
    const created = await client.query(
      `INSERT INTO users (phone, full_name, kyc_tier, kyc_status, bvn_verified, liveness_verified, pin_hash, referral_code)
       VALUES ($1, 'Topton Media', 2, 'verified', true, true, $2, $3) RETURNING id`,
      [PHONE, pinHash, code]
    );
    userId = created.rows[0].id;
    await client.query(`INSERT INTO referral_codes (code, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [code, userId]);
  }

  // ---- Admin (email-based, in admin_users) ----
  await client.query(
    `INSERT INTO admin_users (email, full_name, role, active)
     VALUES ($1, 'Topton Media', 'super_admin', true)
     ON CONFLICT (email) DO UPDATE SET role = 'super_admin', active = true, deactivated_at = NULL`,
    [EMAIL]
  );

  await client.query("COMMIT");
  console.log("Provisioned:");
  console.log(`  customer  phone=${PHONE}  userId=${userId}  PIN set (${PIN.length} digits)`);
  console.log(`  admin     email=${EMAIL}  role=super_admin  active`);
  console.log("Admin login requires a matching account password and enrolled authenticator. See docs/HANDOVER.md section 8.");
} catch (err) {
  await client.query("ROLLBACK");
  throw err;
} finally {
  client.release();
  await pool.end();
}
