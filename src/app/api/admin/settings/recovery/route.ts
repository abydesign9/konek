import {getAdminSession} from "@/lib/admin/session";
import {reviewFactor} from "@/lib/admin/recoverFactor";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";

export async function POST(request:Request){
 const staff=await getAdminSession();
 if(!staff||staff.role!=="super_admin")return Response.json({error:"Access denied."},{status:403});
 try{
  await checkRateLimit("staff_recovery:"+staff.adminUserId,5,900000);
  const b=await request.json().catch(()=>null);
  if(b?.verified===true&&typeof b.email==="string"&&typeof b.request==="string"&&typeof b.evidence==="string"&&typeof b.code==="string"&&
     await reviewFactor(staff.adminUserId,b.request.trim(),b.email.trim().toLowerCase(),b.evidence.trim(),b.code))
    return Response.json({ok:true});
  return Response.json({error:"Check the request, account, evidence reference and fresh authenticator code."},{status:409});
 }catch(e){
  if(e instanceof RateLimitExceededError)return Response.json({error:"Too many attempts. Wait 15 minutes."},{status:429});
  throw e;
 }
}
