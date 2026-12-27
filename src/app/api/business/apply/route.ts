import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { AlreadyHasBusinessError, applyAsBusiness } from "@/lib/business/businessService";

import {InvalidApplication} from "@/lib/business/application";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {PiiKeyError} from "@/lib/crypto/pii";

export async function POST(req: NextRequest) {

  const userId=await getSessionUserId();
  if (!userId) return NextResponse.json({error:"unauthenticated"},{status:401});
  if(req.headers.get("x-konek-workspace")!=="apply"||req.headers.get("x-raviion-applicant")!==userId)
    return NextResponse.json({error:"Open business registration in your own workspace."},{status:403});
  try {
    await checkRateLimit("business-apply:"+userId,10,3600000);
    return NextResponse.json(await applyAsBusiness(userId,await req.json().catch(()=>null)),{status:201});
  } catch(e) {
    if (e instanceof InvalidApplication || e instanceof AlreadyHasBusinessError)
      return NextResponse.json({error:e.message},{status:e instanceof AlreadyHasBusinessError?409:400});
    if(e instanceof RateLimitExceededError)return NextResponse.json({error:"Please try again in an hour."},{status:429});
    if(e instanceof PiiKeyError)return NextResponse.json({error:"Secure registration is temporarily unavailable."},{status:503});
    throw e;
  }
}
