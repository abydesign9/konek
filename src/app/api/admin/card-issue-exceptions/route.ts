import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {simulationAllowed,newOrdersAllowed,unavailable} from "@/lib/security/programmes";
import {CardError} from "@/lib/cards/programme";
import {decideIssueException,listIssueExceptions} from "@/lib/cards/issueExceptions";
import {reconcileCard} from "@/lib/cards/lifecycle";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
async function handle(req:Request){
 const session=await getAdminSession();
 if(!session)return reply({error:"Sign in again."},401);
 if(!await roleHasPermission(session.role,"business.approve"))return reply({error:"Business approval access required."},403);
 if(!simulationAllowed())return unavailable();
 try{
   if(req.method==="GET")return reply({requests:await listIssueExceptions()});
   const data=await req.json().catch(()=>null);
   if(!data||typeof data.id!=="string"||typeof data.approve!=="boolean"||typeof data.reason!=="string")
     return reply({error:"Choose a request and give a reason."},400);
   if(data.approve&&!newOrdersAllowed())return unavailable();
   await checkRateLimit("card_issue_review:"+session.adminUserId,20,60000);
   await decideIssueException(data.id,session.adminUserId,data.approve,data.reason);
   await reconcileCard(data.id);
   return reply({ok:true});
 }catch(e){
   if(e instanceof CardError)return reply({error:e.message},e.status);
   if(e instanceof RateLimitExceededError)return reply({error:"Please wait before trying again."},429);
   throw e;
 }
}
export const GET=handle;
export const POST=handle;
