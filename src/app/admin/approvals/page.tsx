import Link from "next/link";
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
export default async function Approvals({searchParams}:{searchParams:{scope?:string}}){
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
  <nav className="rv-links mb-6" aria-label="Approval scope">{options.map(s=><Link key={s} href={"/admin/approvals?scope="+s} aria-current={scope===s?"page":undefined}>{s}</Link>)}</nav>
  <div className="rv-control-head"><div><h1>Approvals</h1><p>Requests and decisions · {scope}</p></div>{audit&&<Link className="rv-ctl" href="/admin/audit">Audit trail</Link>}</div>
  <section className="rv-surface mb-5"><h2>Decision queue</h2>
   <p className="mt-2 text-text-secondary">{!queues.length?"No review queues assigned to this role.":shown.some(q=>q.count)?shown.reduce((n,q)=>n+q.count,0)+" pending · Open a queue to review evidence and record a decision.":"No pending requests in these queues."}</p></section>
  {!!shown.length&&<section className="rv-surface rv-controls"><h2>Account reviews</h2>
    {shown.some(q=>q.rows.length>0)&&<p className="text-sm text-text-secondary">Oldest first · Up to 25 pending records per queue</p>}
    {shown.flatMap(q=>q.rows.map(r=>({...r,queue:q}))).sort((a,b)=>Number(a.since)-Number(b.since)).map(r=>{
      const q=r.queue;
      const href=q.area==="Business"?"/admin?business="+encodeURIComponent(r.id)+"#business-review":
        q.url+"?review="+encodeURIComponent(r.id)+(q.url==="/admin/program-applications"?"&program="+encodeURIComponent(r.kind):"");
      return <Link className="rv-control-line" key={q.url+r.id} href={href}>
       <span>{(r.label||q.title).slice(0,2).toUpperCase()}</span>
       <div><strong>{r.label||q.title}</strong><small>{q.title} · {r.kind.replaceAll("_"," ")} · {r.since?new Date(r.since).toISOString().slice(0,10):"Pending"}</small></div>
       <b>Review</b><span aria-hidden="true">›</span></Link>;
    })}
    <h3 className="mt-5">All queues</h3>
    {shown.sort((a,b)=>b.count-a.count).map(q=><Link className="rv-control-line" href={q.url} key={q.url}>
     <span aria-hidden="true">{q.title.split(" ").map(t=>t[0]).join("")}</span>
     <div><strong>{q.title}</strong><small>{q.area} · {q.count} pending</small></div><b>{q.count?"Review":"Open"}</b><span aria-hidden="true">›</span></Link>)}
  </section>}
  {registration&&scope!=="Personal"&&<section className="rv-surface mt-5"><h2>Registration</h2><Link className="rv-ctl mt-3" href="/admin/registration">CAC applications →</Link></section>}
 </AdminShell>
}
