import {boundedText,BodyLimit,consume,network,refusal} from "@/lib/budget";
import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { NextRequest, NextResponse } from "next/server";
import { authenticateApiKey, logApiRequest } from "@/lib/business/apiKeyService";

const VALID_SERVICE_TYPES = ["airtime", "data"];
const VALID_NETWORKS = ["mtn", "glo", "airtel", "9mobile"];

// Validation only. No provider, batch processor or wallet dependency.
export async function POST(req: NextRequest) {
  if(!newOrdersAllowed())return unavailable();
  try{
    await consume(["partner-network",network(req),120,60000]);
  }catch(e){return refusal(e);}
  const rawKey=/^Bearer (knk_sandbox_[a-zA-Z0-9_-]{32})$/.exec(req.headers.get("authorization")??"")?.[1];
  const apiKey=rawKey&&await authenticateApiKey(rawKey);
  if(!apiKey||apiKey.mode!=="sandbox")return NextResponse.json({error:"Invalid credential."},{status:401});
  let body;
  try{
    await consume(["distribution-key",apiKey.id,30,60000],["books-tenant",apiKey.businessAccountId,300,60000]);
    body=JSON.parse(await boundedText(req,128000));
  }catch(e){
    if(e instanceof BodyLimit||e instanceof SyntaxError||e instanceof TypeError)
      return NextResponse.json({error:"Invalid request."},{status:e instanceof BodyLimit?413:400});
    return refusal(e);
  }
  const { purpose, items } = body ?? {};

  if (typeof purpose !== "string" || !purpose.trim() || purpose.length>160 || Object.keys(body).some(k=>!["purpose","items"].includes(k))) {
    await logApiRequest(apiKey.id, "POST", "/api/v1/business/distributions", 400, { error: "purpose required" });
    return NextResponse.json({ error: "purpose is required" }, { status: 400 });
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 500) {
    await logApiRequest(apiKey.id, "POST", "/api/v1/business/distributions", 400, { error: "invalid items" });
    return NextResponse.json({ error: "items must be a non-empty array (max 500)" }, { status: 400 });
  }
  for (const item of items) {
    if (
      !item || typeof item!=="object" || Object.keys(item).some(k=>!["serviceType","network","phone","amountMinor"].includes(k)) ||
      !VALID_SERVICE_TYPES.includes(item.serviceType) ||
      !VALID_NETWORKS.includes(item.network) ||
      typeof item.phone !== "string" ||
      !/^\+?\d{10,15}$/.test(item.phone) ||
      !Number.isSafeInteger(item.amountMinor) ||
      item.amountMinor <= 0
    ) {
      await logApiRequest(apiKey.id, "POST", "/api/v1/business/distributions", 400, { error: "invalid item" });
      return NextResponse.json({ error: "each item needs valid serviceType, network, phone, amountMinor" }, { status: 400 });
    }
  }

  await logApiRequest(apiKey.id,"POST","/api/v1/business/distributions",200,{sandbox:true,itemCount:items.length});
  return NextResponse.json({sandbox:true,accepted:items.length,message:"Validation only. No distribution was sent."},
    {headers:{"Cache-Control":"private, no-store"}});
}
