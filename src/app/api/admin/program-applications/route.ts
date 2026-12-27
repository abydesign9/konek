import {NextRequest,NextResponse} from "next/server";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {listApplications} from "@/lib/programs/applicationService";
import {isProgramKey} from "@/lib/programs/programForms";
import {logAudit} from "@/lib/audit";
import {withTransaction} from "@/lib/db";

const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET(req:NextRequest){
  const session=await getAdminSession();
  if(!session)return reply({error:"Sign in required."},401);
  if(!await roleHasPermission(session.role,"programs.review"))return reply({error:"Access denied."},403);
  const program=req.nextUrl.searchParams.get("program")??undefined;
  if(program!==undefined&&!isProgramKey(program))return reply({error:"Choose a programme."},400);
  const applications=await listApplications(program);
  await logAudit(session.adminUserId,"sensitive_view","program_applications",program??"all",{count:applications.length});
  return reply({applications});
}

export async function POST(req:NextRequest){
  const session=await getAdminSession();
  if(!session)return reply({error:"Sign in required."},401);
  if(!await roleHasPermission(session.role,"programs.review"))return reply({error:"Access denied."},403);
  const body=await req.json().catch(()=>null);
  const {id,from,status}=body??{};
  const reason=typeof body?.reason==="string"?body.reason.trim():"";
  if(typeof id!=="string"||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)||
    !(from==="new"&&status==="reviewing"||from==="reviewing"&&(status==="accepted"||status==="rejected"))||
    reason.length<5||reason.length>400){
    return reply({error:"Choose a valid decision and enter a reason between 5 and 400 characters."},400);
  }
  const result=await withTransaction(async db=>{
    const {rows:[row]}=await db.query(`UPDATE program_applications SET status=$3
      WHERE id=$1 AND status=$2 AND lower(email)<>lower($4) RETURNING program`,[id,from,status,session.email]);
    if(!row)return false;
    await db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
      VALUES ($1,'program_review','program_application',$2,$3)`,
      [session.adminUserId,id,{program:row.program,from,status,reason}]);
    return true;
  });
  return result?reply({id,status}):reply({error:"This application changed or belongs to you. Refresh or ask another reviewer."},409);
}
