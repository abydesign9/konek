import Link from "next/link";
import {redirect} from "next/navigation";
import {AdminShell} from "@/components/AdminShell";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {query} from "@/lib/db";
import {logAudit} from "@/lib/audit";

export const dynamic="force-dynamic";
export default async function Approvals(){
 const session=await getAdminSession();
 if(!session)redirect("/admin/login");
 const queues=[
 ["programs.review","Community applications","/admin/program-applications","SELECT count(*) n FROM program_applications WHERE status IN ('new','reviewing')"],
 ["kyc.review","Identity checks","/admin/kyc","SELECT count(*) n FROM kyc_documents WHERE status='pending'"],
 ["business.approve","Business verification","/admin#business-review","SELECT count(*) n FROM business_accounts WHERE kyb_status='pending'"],
 ["agents.manage","Agent applications","/admin/agents","SELECT count(*) n FROM agents WHERE status='pending'"]
 ];
 const visible=await Promise.all(queues.map(async ([permission,title,url,sql])=>{
  if(!await roleHasPermission(session.role,permission))return null;
  const {rows}=await query<{n:string}>(sql);
  return <Link className="rv-panel" href={url} key={permission}><h2>{title}</h2><strong>{rows[0].n} pending →</strong></Link>
 }));
 await logAudit(session.adminUserId,"dashboard_view","dashboard","approvals");
 return <AdminShell adminEmail={session.email}><h1>Approval inbox</h1><p className="my-4">Open each queue to check the evidence and record a decision.</p>
 <div className="grid gap-4 md:grid-cols-2">{visible}{!visible.some(Boolean)&&<p>No review queues assigned to this role.</p>}</div></AdminShell>
}
