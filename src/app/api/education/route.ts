import {getSessionUserId} from "@/lib/auth/session";
import {simulationAllowed,unavailable} from "@/lib/security/programmes";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {dashboard,education,EducationError,preview} from "@/lib/education/service";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
 if(!simulationAllowed())return unavailable();
 const actor=await getSessionUserId();
 if(!actor)return reply({error:"Sign in to continue"},401);
 return reply(await dashboard(actor));
}
export async function POST(req:Request){
 if(!simulationAllowed())return unavailable();
 try{
  const b=await req.json().catch(()=>null);
  if(typeof b?.action!=="string")return reply({error:"Choose an action"},400);
  if(b.action==="preview"){
   await checkRateLimit("education:link:guest",100,60000);
   return reply(await preview(String(b.token)));
  }
  const actor=await getSessionUserId();
  if(!actor)return reply({error:"Sign in to continue"},401);
  await checkRateLimit("education:"+actor,40,60000);
  return reply(await education(actor,b,req.headers.get("Idempotency-Key")??""));
 }catch(e){
  if(e instanceof EducationError)return reply({error:e.message},409);
  if(e instanceof RateLimitExceededError)return reply({error:"Try again later"},429);
  return reply({error:"Check your original request before retrying"},503);
 }
}
