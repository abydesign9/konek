import { NextRequest } from "next/server";
import { privateResponse,reveal } from "@/lib/purchases/protectedDelivery";

export async function GET() {
  return privateResponse({error:"Confirm your transaction PIN to view installation details."},405);
}
export async function POST(req:NextRequest,{params: paramsPromise}:{params: Promise<{txnId:string}>}) {
  const params = await paramsPromise;
  return reveal(req,params.txnId,"esim");
}
