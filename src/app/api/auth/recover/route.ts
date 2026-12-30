import {challengeInput,admitDelivery} from "@/lib/auth/challengeBudget";
import {consume,refusal,Throttled,Capacity} from "@/lib/budget";
import { openCase } from "@/lib/kyc/cases";
import { verifyEmailOtp } from "@/lib/auth/emailOtp";
import { query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { isValidEmail, requestEmailOtp } from "@/lib/auth/emailOtp";
import { recover } from "@/lib/auth/recovery";
import {emailAccess,hasProduct} from "@/lib/auth/product";
import { unavailable } from "@/lib/security/programmes";

export async function POST(req: NextRequest) {
  if (!emailAccess()) return unavailable();
  const input=await challengeInput(req);
  if(input.response)return input.response;
  const body=input.body;
  const business=body?.product==="business";
  const helpPurpose=business?"business_assisted_recovery":"assisted_recovery";
  let email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body?.phone==="string" && !email && ["request","reset"].includes(body.action) ? body.phone.trim() : "";
  if (phone ? !/^\+\d{7,15}$/.test(phone) : !isValidEmail(email) || email.length > 254) return NextResponse.json({error:"Check your email address."},{status:400});
  try {
    const sending=body.action==="request"||body.action==="help_code";
    if (phone) {
      await consume(["recover-phone",phone,6,900000]);
      // The number is a lookup key only. Keep the email challenge and recovery key.
      const {rows}=await query<{email:string}>("SELECT email FROM users WHERE phone=$1 AND status='active' AND email IS NOT NULL",[phone]);
      email=rows[0]?.email?.trim().toLowerCase()||"";
      if(!email){if(sending)await admitDelivery(phone);return sending?NextResponse.json({ok:true}):NextResponse.json({error:"Check your recovery details and request a fresh code."},{status:400});}
    }
    await consume(["recover-account",email,6,900000]);
    if(sending)await admitDelivery(email);
    const account=(await query("SELECT id FROM users WHERE email=$1",[email])).rows[0];
    if(account&&!await hasProduct(account.id,business?"business":"personal")){
      return ["request","help_code","help"].includes(body.action)?NextResponse.json({ok:true}):NextResponse.json({error:"Check your recovery details."},{status:400});
    }
    if (body.action==="help_code") {
      await requestEmailOtp(email,helpPurpose);
      return NextResponse.json({ok:true});
    }
    if (body.action==="help" && typeof body.code==="string" && /^\d{6}$/.test(body.code) &&
        await verifyEmailOtp(email,body.code,helpPurpose)) {
      const result=await query("SELECT id FROM users WHERE email=$1 AND status='active'",[email]);
      if (result.rowCount) await openCase(result.rows[0].id,"lost_key");
      return NextResponse.json({ok:true});
    }
    if (body.action === "request") {
      // Same delivery path for all addresses. The code alone grants no access.
      await requestEmailOtp(email,business?"business_recover":"recover");
      return NextResponse.json({ok:true});
    }
    if (body.action === "reset" && typeof body.code === "string" &&
        typeof body.key === "string" && typeof body.password === "string") {
      const key = await recover(email,body.code,body.key.trim(),body.password,business?"business":"personal");
      if (key) return NextResponse.json({key},{headers:{"Cache-Control":"no-store"}});
    }
    return NextResponse.json({error:"Check your recovery details and request a fresh code."},{status:400});
  } catch (e) {
    if(e instanceof Throttled||e instanceof Capacity)return refusal(e);
    return NextResponse.json({error:"Please try again later."},{status:503});
  }
}
