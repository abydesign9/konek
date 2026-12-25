import {getSessionUserId} from "@/lib/auth/session";
import {requireVerifiedBusiness} from "@/lib/business/requestTeam";
import {PinLockedError,IncorrectPinError,PinNotSetError,InvalidPinFormatError} from "@/lib/auth/pin";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {newOrdersAllowed,simulationAllowed,unavailable} from "@/lib/security/programmes";
import {CardError,type Scope} from "./programme";
import {command,reconcileCard} from "./lifecycle";
import {overview} from "./overview";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function serveCards(req:Request,company:boolean,issueOnly=false){
 if(req.method!=="GET"&&!simulationAllowed())return unavailable();
 const actor=await getSessionUserId();
 if(!actor)return reply({error:"Sign in required"},401);
 const s:Scope={actor};
 if(company){
  const gate=await requireVerifiedBusiness(actor);
  if(!gate.ok)return reply({error:gate.error},gate.status);
  s.business=gate.membership.businessAccountId;
 }
 try{
  if(req.method==="GET")return reply(await overview(s));
  const b=await req.json().catch(()=>null);
  if(!b||typeof b.action!=="string"||issueOnly&&b.action!=="issue")return reply({error:"Review your card order first"},400);
  if(!["lost","freeze","dispute","check"].includes(b.action)&&!newOrdersAllowed())return unavailable();
  await checkRateLimit("card_service:"+actor+":"+b.action,20,60000);
  if(b.action==="check"){
   const list=await overview(s);
   if(!list.cards.some(p=>p.pending.some((i:{id:string})=>i.id===b.instruction)))return reply({error:"Refresh card activity"},409);
   await reconcileCard(b.instruction);
   return reply({ok:true});
  }
  const result=await command(s,b,req.headers.get("Idempotency-Key")??"");
  return reply(result,result.state==="pending"?202:200);
 }catch(e){
  if(e instanceof CardError)return reply({error:e.message},e.status);
  if(e instanceof RateLimitExceededError)return reply({error:"Please wait before retrying"},429);
  if(e instanceof PinLockedError)return reply({error:"Payment PIN locked"},423);
  if(e instanceof PinNotSetError)return reply({error:"Set your payment PIN first"},428);
  if(e instanceof IncorrectPinError||e instanceof InvalidPinFormatError)return reply({error:"Check your payment PIN"},401);
  throw e;
 }
}
