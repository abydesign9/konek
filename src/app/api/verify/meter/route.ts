import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";
import {getSessionUserId} from "@/lib/auth/session";
import {privateResponse} from "@/lib/purchases/protectedDelivery";
import {checkRateLimit} from "@/lib/rateLimit";
import {issueCheck,BillCheckError} from "@/lib/purchases/billCheck";

export async function POST(req:Request){
  if(!newOrdersAllowed()) return unavailable();
  const user=await getSessionUserId();
  if(!user) return privateResponse({error:"Sign in again."},401);
  try{await checkRateLimit("verify_meter:"+user,20,60000);}
  catch{return privateResponse({error:"Too many lookups. Try again later."},429);}
  const body=await req.json().catch(()=>null);
  try{
    const check=await issueCheck(user,{serviceType:body?.serviceType??"electricity",
      network:body?.network??body?.disco,phone:body?.phone??body?.meterNo,meterType:body?.meterType,
      amountMinor:body?.amountMinor,planExternalId:body?.planExternalId});
    return privateResponse(check);
  }catch(e){
    return e instanceof BillCheckError?privateResponse({verified:false,error:e.message},400):unavailable();
  }
}
