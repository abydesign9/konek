import { NextRequest, NextResponse } from "next/server";
import { isValidPhone, verifyOtp } from "@/lib/auth/otp";

import { createSession } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { query } from "@/lib/db";
import { checkRateLimit, clientIp, RateLimitExceededError } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const phone = body?.phone;
  const code = body?.code;


  if (typeof phone !== "string" || !isValidPhone(phone)) {
    return NextResponse.json({ error: "invalid phone" }, { status: 400 });
  }
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: "invalid code" }, { status: 400 });
  }

  // Throttle so a 6-digit OTP can't be brute forced (per phone and per IP).
  try {
    await checkRateLimit(`otp_verify:${phone}`, 10, 15 * 60 * 1000);
    await checkRateLimit(`otp_verify:ip:${clientIp(req)}`, 30, 15 * 60 * 1000);
  } catch (err) {
    if (err instanceof RateLimitExceededError) {
      return NextResponse.json({ error: "Too many attempts. Please try again shortly." }, { status: 429 });
    }
    throw err;
  }

  const valid = await verifyOtp(phone, code);
  if (!valid) {
    return NextResponse.json({ error: "invalid or expired code" }, { status: 401 });
  }

  // Retain legacy phone sign-in without bypassing intake or email step-up.
  const legacy = await query(`SELECT id FROM users WHERE phone=$1 AND NOT EXISTS
    (SELECT 1 FROM personal_access WHERE user_id=users.id)`,[phone]);
  const userId = legacy.rows[0]?.id;
  if (!userId) return NextResponse.json({error:"Sign in with email or register first."},{status:401});

  // A closed account's sessions are already revoked (see closeAccount()),
  // but that only matters once one exists — this is what actually stops
  // a closed or suspended account from getting back in via a fresh login.
  const { rows: statusRows } = await query<{ status: string }>(`SELECT status FROM users WHERE id = $1`, [userId]);
  if (statusRows[0]?.status === "closed" || statusRows[0]?.status === "suspended") {
    return NextResponse.json({ error: "This account is not active. Contact support for help." }, { status: 403 });
  }

  await createSession(userId, { userAgent: req.headers.get("user-agent"), ip: clientIp(req) });
  await logAudit(userId, "login", "user", userId, { phone });

  return NextResponse.json({ ok: true });
}
