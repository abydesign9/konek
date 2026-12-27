import {checkRateLimit,clientIp,RateLimitExceededError} from "@/lib/rateLimit";
import {respond} from "@/lib/books/quote";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request){
 const closed=()=>reply({error:"Link unavailable."},404);
 if(process.env.BUSINESS_BOOKS!=="true")return closed();
 try{
   await checkRateLimit("review-quote:"+clientIp(req),30,60000);
   const body=await req.json();
   return reply(await respond(body.token,body.action));
 }catch(e){
   if(e instanceof RateLimitExceededError)return reply({error:"Please wait."},429);
   return closed();
 }
}
