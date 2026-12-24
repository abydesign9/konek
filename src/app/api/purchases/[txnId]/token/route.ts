import { NextRequest } from "next/server";
import { reveal } from "@/lib/purchases/protectedDelivery";

export async function POST(req:NextRequest,{params}:{params:{txnId:string}}) {
  return reveal(req,params.txnId,"electricity");
}
