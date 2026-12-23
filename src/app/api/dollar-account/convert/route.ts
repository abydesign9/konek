import { IdempotencyConflictError } from "@/lib/idempotency";
import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { convertUsdToNgn, InsufficientUsdBalanceError } from "@/lib/dollarAccount/convertUsdToNgn";

export async function POST(req: NextRequest) {
  if (!newOrdersAllowed()) return unavailable();
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const usdMinor = body?.usdMinor;
  const idempotencyKey = body?.idempotencyKey;

  if (!Number.isSafeInteger(usdMinor) || usdMinor <= 0) {
    return NextResponse.json({ error: "usdMinor must be a positive integer" }, { status: 400 });
  }
  if (typeof idempotencyKey !== "string" || idempotencyKey.length < 8) {
    return NextResponse.json({ error: "idempotencyKey is required" }, { status: 400 });
  }

  try {
    const result = await convertUsdToNgn(userId, usdMinor, idempotencyKey);
    return NextResponse.json({...result,execution:"internal_balance_conversion"});
  } catch (err) {
    if (err instanceof IdempotencyConflictError) return NextResponse.json({error:"Conversion details changed"},{status:409});
    if (err instanceof InsufficientUsdBalanceError) {
      return NextResponse.json({ error: err.message }, { status: 402 });
    }
    throw err;
  }
}
