import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { AlreadyHasAccountError, createGlobalAccount, KycTierTooLowError } from "@/lib/dollarAccount/dollarAccountService";

export async function POST(req: Request) {
  if (!newOrdersAllowed()) return unavailable();
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  try {
    const body = await req.json().catch(() => ({}));

    const currency=body?.currency??"USD";
    if(!["USD","GBP","EUR"].includes(currency)|| (body?.payer && body.payer!=="self"))
      return NextResponse.json({error:"Review permitted payers at /wallet/money"},{status:422});
    const result = await createGlobalAccount(userId, currency);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof KycTierTooLowError) {
      return NextResponse.json({ error: err.message, code: "kyc_tier_too_low" }, { status: 403 });
    }
    if (err instanceof AlreadyHasAccountError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }
}
