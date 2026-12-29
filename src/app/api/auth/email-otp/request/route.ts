import {challengeInput,admitDelivery} from "@/lib/auth/challengeBudget";
import {refusal,Throttled,Capacity} from "@/lib/budget";
import { eligible } from "@/lib/auth/intake";
import {emailAccess} from "@/lib/auth/product";
import { unavailable } from "@/lib/security/programmes";
import { NextRequest, NextResponse } from "next/server";
import { isValidEmail, requestEmailOtp } from "@/lib/auth/emailOtp";
import { ProviderHttpError, ProviderNetworkError, ProviderTimeoutError, CircuitOpenError } from "@/lib/http/resilientHttp";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";

// Sends an email verification code. Two modes:
//   - signup (default, unauthenticated): to the supplied email, enumeration-safe.
//   - change_pin / change_password (authenticated): to the logged-in user's own
//     email, ignoring any client-supplied address.
export async function POST(req: NextRequest) {
  const input=await challengeInput(req);
  if(input.response)return input.response;
  const body=input.body;
  if(!emailAccess())return unavailable();
  if(body.purpose!==undefined&&!["signup","change_pin","change_password"].includes(body.purpose)){
    return NextResponse.json({error:"Unknown verification purpose."},{status:400});
  }
  const business=body?.product==="business";
  const purpose = body?.purpose === "change_pin" || body?.purpose === "change_password" ? body.purpose : "signup";

  try {
    if (purpose === "signup") {
      if (!eligible(body?.intake)) return unavailable();
      const email = body?.email;
      if (typeof email !== "string" || email.length>254 || !isValidEmail(email)) {
        return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
      }
      const normalized = email.trim().toLowerCase();
      await admitDelivery(normalized);

      // Don't reveal whether the email already has an account (enumeration), but
      // do avoid emailing an OTP for one — signup would fail anyway.
      const { rows } = await query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [normalized]);
      if (rows[0]) return NextResponse.json({ ok: true });

      await requestEmailOtp(normalized, business?"business_signup":"signup");
      return NextResponse.json({ ok: true });
    }

    // Sensitive change: always send to the account's own verified email.
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
    const { rows } = await query<{ email: string | null }>(`SELECT email FROM users WHERE id = $1`, [userId]);
    const email = rows[0]?.email;
    if (!email) return NextResponse.json({ error: "No email on file" }, { status: 400 });

    await admitDelivery(email);
    await requestEmailOtp(email, purpose);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if(err instanceof Throttled||err instanceof Capacity)return refusal(err);
    if (
      err instanceof ProviderHttpError ||
      err instanceof ProviderNetworkError ||
      err instanceof ProviderTimeoutError ||
      err instanceof CircuitOpenError
    ) {
      return NextResponse.json(
        { error: "We couldn't send the email right now. Please try again in a moment." },
        { status: 502 }
      );
    }
    if (err instanceof Error && err.message === "Missing DATABASE_URL env var") {
      return NextResponse.json({ error: "Service is temporarily unavailable. Please try again shortly." }, { status: 503 });
    }
    return NextResponse.json({ error: "Couldn't send the code — try again" }, { status: 500 });
  }
}
