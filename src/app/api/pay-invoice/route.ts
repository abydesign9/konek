import {simulationAllowed,unavailable} from "@/lib/security/programmes";
import {checkRateLimit,clientIp} from "@/lib/rateLimit";
import {checkout} from "@/lib/commerce/service";
export async function POST(req:Request){
 if(!simulationAllowed())return unavailable();
 try{
  await checkRateLimit("invoice:"+clientIp(req),30,60000);
  const b=await req.json();
  if(!["view","pay"].includes(b.action)||b.action==="pay"&&(b.method!=="lab"||b.currency!=="USD"))return unavailable();
  return Response.json(await checkout(b.token,b.action==="pay"?{amount:b.amount,key:req.headers.get("Idempotency-Key")??"",version:b.version}:undefined),{headers:{"Cache-Control":"private, no-store"}});
 }catch{return unavailable();}
}
