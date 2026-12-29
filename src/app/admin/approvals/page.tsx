import {DecisionQueue} from "./DecisionQueue";
import {redirect} from "next/navigation";
import {AdminShell} from "@/components/AdminShell";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {query} from "@/lib/db";
import {logAudit} from "@/lib/audit";

export const dynamic="force-dynamic";
const records:Record<string,string>={
 "programs.review":"SELECT id,full_name AS label,program AS kind,created_at AS since FROM program_applications WHERE status IN ('new','reviewing')",
 "kyc.review":"SELECT d.id,u.full_name AS label,d.document_type AS kind,d.submitted_at AS since FROM kyc_documents d JOIN users u ON u.id=d.user_id WHERE d.status='pending'",
 "business.approve":"SELECT id,legal_name AS label,business_type AS kind,created_at AS since FROM business_accounts WHERE kyb_status='pending' AND NOT management_only",
 "agents.manage":"SELECT a.id,u.full_name AS label,a.tier AS kind,a.created_at AS since FROM agents a JOIN users u ON u.id=a.user_id WHERE a.status='pending'"
};
type Pending={id:string;label:string|null;kind:string;since:Date|null};
const sources=[
 ["programs.review","Community applications","/admin/program-applications","Personal"],
 ["kyc.review","Identity checks","/admin/kyc","Personal"],
 ["business.approve","Business verification","/admin#business-review","Business"],
 ["agents.manage","Agent applications","/admin/agents","Personal"]
];
export default async function Approvals({searchParams: searchParamsPromise}:{searchParams: Promise<{scope?:string}>}){
  const searchParams = await searchParamsPromise;
 const session=await getAdminSession();
 if(!session)redirect("/admin/login");
 const scoped=await Promise.all(sources.map(async ([permission,title,url,area])=>{
  if(!await roleHasPermission(session.role,permission))return null;
  const {rows}=await query<Pending & {n:string}>(`SELECT *,count(*) OVER() n FROM (${records[permission]}) q ORDER BY since ASC NULLS LAST,id LIMIT 25`);
  return {title,url,area,rows,count:Number(rows[0]?.n??0)};
 }));
 const queues=scoped.filter((x):x is NonNullable<typeof x>=>!!x);
 const options=["All",...new Set(queues.map(q=>q.area))];
 const scope=options.find(s=>s===searchParams.scope)??"All";
 const shown=queues.filter(q=>scope==="All"||q.area===scope);
 const audit=session.role==="super_admin"&&await roleHasPermission(session.role,"roles.manage");
 const registration=process.env.BUSINESS_BOOKS==="true"&&process.env.ASSISTED_REGISTRATION==="true"&&
  (await Promise.all(["manage","verify","process","finance","audit","support"].map(k=>roleHasPermission(session.role,"cac."+k)))).some(Boolean);
 await logAudit(session.adminUserId,"dashboard_view","dashboard","approvals",{scope});
 return <AdminShell adminEmail={session.email}>
  <DecisionQueue scope={scope} options={options} shown={shown} assigned={!!queues.length} audit={audit} registration={registration}/>
 </AdminShell>
}
