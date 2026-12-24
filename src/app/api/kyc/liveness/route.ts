import { recordCheckConsent } from "@/lib/kyc/consent";
import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  DuplicateFaceError,
  KycStepOutOfOrderError,
  submitLiveness,
  VerificationFailedError,
} from "@/lib/kyc/kycService";
import { checkRateLimit, RateLimitExceededError } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  if (!newOrdersAllowed()) return unavailable();
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  if (body?.fixture!==true) return NextResponse.json({error:"Only synthetic checks are available."},{status:400});
  const imageRef = "fixture_"+userId;

  try {
    await checkRateLimit(`kyc_liveness:${userId}`, 5, 10 * 60 * 1000);
  } catch (err) {
    if (err instanceof RateLimitExceededError) {
      return NextResponse.json({ error: "Too many attempts — try again shortly" }, { status: 429 });
    }
    throw err;
  }

  try {
    if (!await recordCheckConsent(userId,body,"liveness")) {
      return NextResponse.json({error:"Confirm the identity check consent first."},{status:400});
    }
    const status = await submitLiveness(userId, imageRef);
    return NextResponse.json(status);
  } catch (err) {
    if (err instanceof KycStepOutOfOrderError) {
      return NextResponse.json({ error: err.message, code: "kyc_step_out_of_order" }, { status: 409 });
    }
    if (err instanceof DuplicateFaceError) {
      return NextResponse.json({ error: err.message, code: "duplicate_face" }, { status: 409 });
    }
    if (err instanceof VerificationFailedError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    throw err;
  }
}
