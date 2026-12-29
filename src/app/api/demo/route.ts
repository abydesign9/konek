import {getSessionUserId} from "@/lib/auth/session";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {desk,DemoError,perform} from "@/lib/demo/service";

function reply(body:unknown,status=200){
  return Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}
async function handle(req:Request){
  const business=new URL(req.url).pathname==="/api/business/payment-tests";
  if(process.env.VERCEL_ENV && (process.env.NEXT_PUBLIC_TEST_CHECKOUT!=="true" ||
     process.env.KONEK_PROVIDER_DISABLED!=="true" || process.env.KONEK_PROGRAMME_REVOKED!=="true" ||
     process.env.ENABLE_MOCKS!=="false"))return reply({error:"Test payments unavailable."},404);
  const owner=await getSessionUserId();
  if(!owner)return reply({error:"Sign in to continue."},401);
  const area=new URL(req.url).searchParams.get("area");
  if((area==="business")!==business)return reply({error:"Choose the correct portal."},403);
  try{
    if(req.method==="GET")return reply(await desk(owner,area));
    await checkRateLimit("demo:"+owner,40,60000);
    const data=await req.json().catch(()=>null);
    const receipt=await perform(owner,area,req.headers.get("Idempotency-Key")??"",data);
    return reply({receipt,...await desk(owner,area)});
  }catch(e){
    if(e instanceof DemoError)return reply({error:e.message},409);
    if(e instanceof RateLimitExceededError)return reply({error:"Wait a minute and try again."},429);
    throw e;
  }
}
export const GET=handle;
export const POST=handle;
