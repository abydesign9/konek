import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { confirmChange } from "@/lib/auth/confirmChange";
import {
  changePin,
  hasPinSet,
  IncorrectPinError,
  InvalidPinFormatError,
  PinAlreadySetError,
  PinNotSetError,
  setPin,
} from "@/lib/auth/pin";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  return NextResponse.json({ hasPin: await hasPinSet(userId) });
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const pin = body?.pin;
  if (typeof pin !== "string") {
    return NextResponse.json({ error: "pin is required" }, { status: 400 });
  }

  try {
    await setPin(userId, pin);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof InvalidPinFormatError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof PinAlreadySetError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }
}

// Self-service change — requires the current PIN. Distinct from POST
// above (first-time set only) and from the admin reset flow (clears it
// outright, no current-PIN check, for a customer who's locked out).
export async function PATCH(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const currentPin = body?.currentPin;
  const newPin = body?.newPin;
  if(typeof newPin!=="string"||!/^\d{4}$/.test(newPin)||currentPin===newPin)
    return NextResponse.json({error:"Choose a different four-digit PIN."},{status:400});
  const proof=await confirmChange(userId,currentPin,body?.currentPassword);
  if(proof instanceof Response)return proof;
  try {
    if(!await changePin(userId,proof,newPin))return NextResponse.json({error:"Your credentials changed. Start again."},{status:409});
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof InvalidPinFormatError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof PinNotSetError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof IncorrectPinError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    throw err;
  }
}
