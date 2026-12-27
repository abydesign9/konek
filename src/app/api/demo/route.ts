import {getSessionUserId} from "@/lib/auth/session";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {desk,DemoError,perform} from "@/lib/demo/service";

function reply(body:unknown,status=200){
  return Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}
async function handle(req:Request){
  const owner=await getSessionUserId();
  if(!owner)return reply({error:"Sign in to try the demo."},401);
  const area=new URL(req.url).searchParams.get("area");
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
