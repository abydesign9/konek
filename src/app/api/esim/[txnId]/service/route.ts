import { newOrdersAllowed, simulationAllowed, unavailable } from "@/lib/security/programmes";
import { getSessionUserId } from "@/lib/auth/session";
import { verifyPin } from "@/lib/auth/pin";
import { checkRateLimit } from "@/lib/rateLimit";
import { privateResponse } from "@/lib/purchases/protectedDelivery";
import { serviceOrder } from "@/lib/esim/service";

type Context={params:Promise<{txnId:string}>};
async function handle(req:Request,{params}:Context,read:boolean) {
  const {txnId}=await params;
  if(!simulationAllowed() || (!read && !newOrdersAllowed())) return unavailable();
  const user=await getSessionUserId();
  if(!user) return privateResponse({error:"Sign in again."},401);
  if(!/^[0-9a-f-]{36}$/i.test(txnId)) return privateResponse({error:"Order unavailable."},404);
  const body=read?{action:"inspect"}:await req.json().catch(()=>null);
  if(!read) {
    if(!["topup","cancel"].includes(body?.action)||typeof body?.pin!=="string"||!/^\d{4}$/.test(body.pin))
      return privateResponse({error:"Confirm the action with your PIN."},400);
    try {await checkRateLimit("esim-service:"+user,8,900000);await verifyPin(user,body.pin);}
    catch {return privateResponse({error:"PIN not confirmed. Check your security settings."},403);}
  }
  try {return privateResponse(await serviceOrder(user,txnId,body));}
  catch {return privateResponse({error:"Check the original order, price and wallet balance before continuing."},409);}
}
export function GET(req:Request,ctx:Context){return handle(req,ctx,true);}
export function POST(req:Request,ctx:Context){return handle(req,ctx,false);}
