import {getSessionUserId} from "@/lib/auth/session";
import {simulationAllowed,unavailable} from "@/lib/security/programmes";
import {checkRateLimit} from "@/lib/rateLimit";
import {command,desk} from "@/lib/commerce/service";
import {CommerceError} from "@/lib/commerce/rules";
import {agent} from "@/lib/commerce/agent";
const reply=(x:unknown,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"private, no-store"}});
async function handle(req:Request){
 if(!simulationAllowed())return unavailable();
 const actor=await getSessionUserId(),company=req.headers.get("x-konek-workspace");
 if(!actor||!company)return reply({error:"Select a verified workspace"},403);
 try{
  if(req.method==="GET")return reply(await desk({actor,company}));
  await checkRateLimit("commerce:"+actor,45,60000);
  const b=await req.json();
  if(b.action==="agent")return reply(await agent({actor,company},b.id));
  return reply(await command({actor,company},b,req.headers.get("Idempotency-Key")??""));
 }catch(e){return reply({error:e instanceof CommerceError?e.message:"Refresh your workspace and check the original request or PIN."},409);}
}
export const GET=handle;
export async function POST(req:Request){return handle(req);}
