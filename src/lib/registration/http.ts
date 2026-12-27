import {getSessionUserId} from "@/lib/auth/session";
import {getAdminSession} from "@/lib/admin/session";
import {BookError} from "@/lib/books/math";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {registration} from "./service";

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
export async function handle(req:Request,staff:boolean){
 if(process.env.BUSINESS_BOOKS!=="true"||process.env.ASSISTED_REGISTRATION!=="true")return reply({error:"Registration is unavailable."},404);
 try{
   const actor=staff?(await getAdminSession())?.adminUserId:await getSessionUserId();
   if(!actor)return reply({error:"Sign in again."},401);
   await checkRateLimit("assisted-"+staff+":"+actor,80,60000);
   const raw=await req.text();
   if(raw.length>2900000)return reply({error:"File too large."},413);
   const input=JSON.parse(raw);
   if(!input||typeof input!=="object"||Array.isArray(input))return reply({error:"Invalid request."},400);
   return reply(await registration({actor,staff,company:staff?undefined:req.headers.get("x-konek-workspace")??""},input));
 }catch(e){
   if(e instanceof BookError)return reply({error:e.message},e.status);
   if(e instanceof RateLimitExceededError)return reply({error:"Please wait and retry."},429);
   if(e instanceof SyntaxError)return reply({error:"Invalid request."},400);
   return reply({error:"Unable to confirm. Refresh the application before retrying."},503);
 }
}
