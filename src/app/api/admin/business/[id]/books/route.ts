import {getAdminSession} from "@/lib/admin/session";
import {manageBooks} from "@/lib/books/admin";
import {BookError} from "@/lib/books/math";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function handle(req:Request,{params}:{params:{id:string}}){
  if(process.env.BUSINESS_BOOKS!=="true")return reply({error:"Disabled."},404);
  const staff=await getAdminSession();
  if(!staff)return reply({error:"Sign in required."},401);
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(params.id))return reply({error:"Invalid business."},400);
  try{
    await checkRateLimit("books-admin:"+staff.adminUserId,30,60000);
    const change=req.method==="POST"?await req.json().catch(()=>null):undefined;
    if(req.method==="POST"&&!change)return reply({error:"Invalid request."},400);
    return reply(await manageBooks(staff.adminUserId,params.id,change));
  }catch(e){
    if(e instanceof RateLimitExceededError)return reply({error:"Try again in a minute."},429);
    if(e instanceof BookError)return reply({error:e.message},e.status);
    return reply({error:"Refresh and check the current access status."},503);
  }
}
export const GET=handle;
export const POST=handle;
