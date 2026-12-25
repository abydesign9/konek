import {simulationAllowed,unavailable} from "@/lib/security/programmes";
import {checkRateLimit,clientIp} from "@/lib/rateLimit";
import {getSessionUserId} from "@/lib/auth/session";
import {checkout,subscribe} from "@/lib/commerce/service";
export async function POST(req:Request){
 if(!simulationAllowed())return unavailable();
 try{
  await checkRateLimit("invoice:"+clientIp(req),30,60000);
  const b=await req.json();
  if(b.action==="reminders"&&typeof b.enabled==="boolean"){
   const user=await getSessionUserId();
   if(!user)return Response.json({error:"Sign in first"},{status:401});
   return Response.json(await subscribe(b.token,user,b.enabled),{headers:{"Cache-Control":"no-store"}});
  }
  if(!["view","pay"].includes(b.action)||b.action==="pay"&&(b.method!=="lab"||b.currency!=="USD"))return unavailable();
  return Response.json(await checkout(b.token,b.action==="pay"?{amount:b.amount,key:req.headers.get("Idempotency-Key")??"",version:b.version}:undefined),{headers:{"Cache-Control":"private, no-store"}});
 }catch{return unavailable();}
}
