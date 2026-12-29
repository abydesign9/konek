import {challengeInput,admitDelivery} from "@/lib/auth/challengeBudget";
import {refusal} from "@/lib/budget";
import { NextRequest, NextResponse } from "next/server";
import { isValidPhone, requestOtp } from "@/lib/auth/otp";

export async function POST(req: NextRequest) {
  const input=await challengeInput(req);
  if(input.response)return input.response;
  const body=input.body;
  const phone = body?.phone;

  if (typeof phone !== "string" || !isValidPhone(phone)) {
    return NextResponse.json(
      { error: "phone must be in E.164 format, e.g. +2348012345678" },
      { status: 400 }
    );
  }

  try{
    await admitDelivery(phone,"sms");
    await requestOtp(phone);
    return NextResponse.json({ok:true});
  }catch(e){return refusal(e);}
}
