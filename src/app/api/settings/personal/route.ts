import {getSessionUserId} from "@/lib/auth/session";
import {updatePersonal} from "@/lib/profile/personal";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";

export async function POST(req:Request){
  const owner=await getSessionUserId();
  if(!owner)return Response.json({error:"Sign in again."},{status:401});
  const b=await req.json().catch(()=>null);
  if(b?.account!==owner)return Response.json({error:"Your account changed. Reload this page."},{status:409});
  try{await checkRateLimit("personal:"+owner,60,60000);}
  catch(e){
    if(e instanceof RateLimitExceededError)return Response.json({error:"Wait a minute and try again."},{status:429});
    throw e;
  }
  const revision=await updatePersonal(owner,b.key,b.value,b.revision);
  if(revision===undefined)return Response.json({error:"Check your settings and try again."},{status:400});
  if(revision===null)return Response.json({error:"These settings changed elsewhere. Reload to see the latest version."},{status:409});
  return Response.json({revision});
}
