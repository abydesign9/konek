import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { beginFunding } from "@/lib/wallet/ngn";
import { assertKycTier, KYC_TIER, KycGateError } from "@/lib/kyc/tiers";
import { checkRateLimit, RateLimitExceededError } from "@/lib/rateLimit";

const MIN_AMOUNT_MINOR = 10000; // ₦100

export async function POST(req: NextRequest) {
  if (!newOrdersAllowed()) return unavailable();
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  // Each funding attempt initializes a Paystack charge (a paid vendor call).
  // Cap attempts per user so the endpoint can't be hammered into runaway
  // gateway calls or a flood of pending transactions.
  try {
    await checkRateLimit(`wallet_fund:${userId}`, 10, 60 * 1000);
  } catch (err) {
    if (err instanceof RateLimitExceededError) {
      return NextResponse.json({ error: "Too many attempts. Please try again shortly." }, { status: 429 });
    }
    throw err;
  }

  const body = await req.json().catch(() => null);
  const amountMinor = body?.amountMinor;
  const idempotencyKey = body?.idempotencyKey;

  if (!Number.isSafeInteger(amountMinor) || amountMinor < MIN_AMOUNT_MINOR) {
    return NextResponse.json({ error: `amountMinor must be an integer >= ${MIN_AMOUNT_MINOR}` }, { status: 400 });
  }
  if (typeof idempotencyKey !== "string" || idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return NextResponse.json({ error: "idempotencyKey is required" }, { status: 400 });
  }

  // Tier 1 (BVN/NIN) is the gate for any money movement — you cannot fund a
  // wallet while only browse-tier. Everything downstream (VTU, eSIM) needs a
  // funded wallet, so this is the single choke point for the transact tier.
  try {
    await assertKycTier(userId, KYC_TIER.TRANSACT);
  } catch (err) {
    if (err instanceof KycGateError) {
      return NextResponse.json(
        { error: err.message, code: err.code, requiredTier: err.requiredTier },
        { status: 403 }
      );
    }
    throw err;
  }

  return beginFunding(userId,amountMinor,idempotencyKey);
}
