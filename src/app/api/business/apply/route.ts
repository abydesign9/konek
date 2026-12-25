import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { AlreadyHasBusinessError, applyAsBusiness } from "@/lib/business/businessService";

import {InvalidApplication} from "@/lib/business/application";
import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";

export async function POST(req: NextRequest) {
  if (!newOrdersAllowed()) return unavailable();
  const userId=await getSessionUserId();
  if (!userId) return NextResponse.json({error:"unauthenticated"},{status:401});
  try {
    return NextResponse.json(await applyAsBusiness(userId,await req.json().catch(()=>null)),{status:201});
  } catch(e) {
    if (e instanceof InvalidApplication || e instanceof AlreadyHasBusinessError)
      return NextResponse.json({error:e.message},{status:e instanceof AlreadyHasBusinessError?409:400});
    throw e;
  }
}
