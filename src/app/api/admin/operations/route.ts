import {operations} from "@/lib/admin/operations";
import {simulationAllowed,unavailable} from "@/lib/security/programmes";
import {getAdminSession} from "@/lib/admin/session";
import {CommerceError} from "@/lib/commerce/rules";
import {checkRateLimit} from "@/lib/rateLimit";
export async function POST(req:Request){
 if(!simulationAllowed())return unavailable();
 const session=await getAdminSession();
 if(!session)return unavailable();
 try{
  await checkRateLimit("ops:"+session.adminUserId,75,60000);
  const result=await operations(session.adminUserId,await req.json());
  return Response.json(result,{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return Response.json({error:e instanceof CommerceError?e.message:"Check your reference and permissions."},{status:409,headers:{"Cache-Control":"no-store"}});}
}
