import {admitDelivery} from "@/lib/auth/challengeBudget";
import {refusal} from "@/lib/budget";
import { requestEmailOtp, verifyEmailOtp } from "@/lib/auth/emailOtp";
import {emailAccess,hasProduct} from "@/lib/auth/product";
import { unavailable } from "@/lib/security/programmes";
import { NextRequest, NextResponse } from "next/server";
import { verifyPasswordLogin, InvalidCredentialsError } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import {loginInput} from "@/lib/loginBudget";
import {clientIp} from "@/lib/rateLimit";
import { query } from "@/lib/db";

export async function POST(req: NextRequest) {
  const input=await loginInput(req,false);
  if(input.response)return input.response;
  const body=input.body;
  const business=body?.product==="business";
  const email = body?.email;
  const password = body?.password;

  if (typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json({ error: "email and password are required" }, { status: 400 });
  }

  try {
    const { userId, verifiedHash } = await verifyPasswordLogin(email, password);

    // Same status guard as the OTP path — a closed/suspended account
    // never gets a fresh session, regardless of which door it comes in.
    const { rows: statusRows } = await query<{ status: string }>(`SELECT status FROM users WHERE id = $1`, [userId]);
    if (statusRows[0]?.status === "closed" || statusRows[0]?.status === "suspended") {
      return NextResponse.json({ error: "This account is not active. Contact support for help." }, { status: 403 });
    }

    if(!await hasProduct(userId,business?"business":"personal"))throw new InvalidCredentialsError();
    const purpose=business?"business_login":"login_email";
    const enrolled = await query("SELECT 1 FROM personal_access WHERE user_id=$1",[userId]);
    if (enrolled.rowCount) {
      if (!emailAccess()) return unavailable();
      if (!body.code) {
        try{await admitDelivery(email);}catch(e){return refusal(e);}
        try{await requestEmailOtp(email,purpose);}catch{return NextResponse.json({error:"Could not deliver your sign-in code. Please try again later."},{status:503});}
        return NextResponse.json({challenge:true},{status:202});
      }
      if (typeof body.code !== "string" || !/^\d{6}$/.test(body.code) ||
          !await verifyEmailOtp(email,body.code,purpose)) throw new InvalidCredentialsError();
    }
    await createSession(userId, { business,verifiedHash, userAgent: req.headers.get("user-agent"), ip: clientIp(req) });
    await logAudit(userId, "login", "user", userId, { method: "email_password" });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof InvalidCredentialsError) return NextResponse.json({ error: err.message }, { status: 401 });
    throw err;
  }
}
