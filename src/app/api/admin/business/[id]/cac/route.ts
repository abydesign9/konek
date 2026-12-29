import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import {query} from "@/lib/db";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request,{params: paramsPromise}:{params: Promise<{id:string}>}){
  const params = await paramsPromise;
  const staff=await getAdminSession();
  if(!staff)return reply({error:"Sign in required."},401);
  if(!await roleHasPermission(staff.role,"business.approve"))return reply({error:"Access denied."},403);
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(params.id))return reply({error:"Invalid business."},400);
  const body=await req.json().catch(()=>null);
  const reason=typeof body?.reason==="string"?body.reason.trim():"";
  if(reason.length<5||reason.length>160)return reply({error:"Enter a review reason between 5 and 160 characters."},400);
  try{await checkRateLimit("cac-review:"+staff.adminUserId,30,60000);}
  catch(e){
    if(e instanceof RateLimitExceededError)return reply({error:"Try again in a minute."},429);
    throw e;
  }
  const {rows:[company]}=await query(`SELECT b.legal_name,b.brand_name,b.reg_number FROM business_accounts b
    JOIN business_applications a ON a.business_id=b.id AND a.applicant_id=b.owner_user_id
    WHERE b.id=$1 AND b.kyb_status='pending' AND b.reg_country='NG'`,[params.id]);
  if(!company)return reply({error:"This application is no longer pending."},409);
  await logAudit(staff.adminUserId,"sensitive_view","business_account",params.id,{reason,field:"cac_registration"});
  return reply(company);
}
