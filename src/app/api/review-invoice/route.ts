import {getSessionUserId} from "@/lib/auth/session";
import {checkRateLimit,clientIp,RateLimitExceededError} from "@/lib/rateLimit";
import {reviewInvoice} from "@/lib/books/collection";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request){
 const closed=()=>reply({error:"Link unavailable."},404);
 if(process.env.BUSINESS_BOOKS!=="true")return closed();
 try{
   await checkRateLimit("review-invoice:"+clientIp(req),30,60000);
   const raw=await req.text();
   if(raw.length>512)return closed();
   const body=JSON.parse(raw);
   return reply(await reviewInvoice(body.token,body.action,await getSessionUserId()));
 }catch(e){
   if(e instanceof RateLimitExceededError)return reply({error:"Please wait."},429);
   return closed();
 }
}
