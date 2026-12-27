import {getSessionUserId} from "@/lib/auth/session";
import {changeDraft,readDraft} from "@/lib/business/cac";
import {InvalidApplication} from "@/lib/business/application";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
async function handle(req:Request){
  const owner=await getSessionUserId();
  if(!owner)return reply({error:"Sign in again."},401);
  if(req.headers.get("x-konek-workspace")!=="apply"||req.headers.get("x-raviion-applicant")!==owner)
    return reply({error:"Open business registration from your personal account."},403);
  try{
    if(req.method==="GET")return reply(await readDraft(owner));
    await checkRateLimit("cac-draft:"+owner,30,60000);
    const body=await req.json().catch(()=>null);
    return reply({draft:await changeDraft(owner,body?.version,body?.draft)});
  }catch(error){
    if(error instanceof InvalidApplication)return reply({error:error.message},400);
    if(error instanceof RateLimitExceededError)return reply({error:"Wait a minute and try again."},429);
    return reply({error:"Your draft is unavailable. Try again later."},503);
  }
}
export const GET=handle;
export const POST=handle;
