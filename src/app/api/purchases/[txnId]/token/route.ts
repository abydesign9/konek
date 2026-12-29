import { NextRequest } from "next/server";
import { reveal } from "@/lib/purchases/protectedDelivery";

export async function POST(req:NextRequest,{params: paramsPromise}:{params: Promise<{txnId:string}>}) {
  const params = await paramsPromise;
  return reveal(req,params.txnId,"electricity");
}
