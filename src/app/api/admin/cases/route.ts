import {operations} from "@/lib/admin/operations";

import {getAdminSession} from "@/lib/admin/session";
import {CommerceError} from "@/lib/commerce/rules";
import {checkRateLimit} from "@/lib/rateLimit";
export async function POST(req:Request){

 const session=await getAdminSession();
 if(!session)return Response.json({error:"Sign in again."},{status:401});
 try{
  await checkRateLimit("ops:"+session.adminUserId,75,60000);
  const body=await req.json().catch(()=>null);
  if(!body||typeof body.action!=="string"||typeof body.area!=="string")return Response.json({error:"Select a valid case action."},{status:400});
  const result=await operations(session.adminUserId,body,true);
  return Response.json(result,{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){return Response.json({error:e instanceof CommerceError?e.message:"Check your reference and permissions."},{status:409,headers:{"Cache-Control":"no-store"}});}
}
