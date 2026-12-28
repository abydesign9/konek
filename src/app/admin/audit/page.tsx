import {suspensionHistory} from "@/lib/admin/adminUsers";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {AdminShell} from "@/components/AdminShell";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {query} from "@/lib/db";
import {logAudit} from "@/lib/audit";

export const dynamic="force-dynamic";
export default async function Audit({searchParams}:{searchParams:{q?:string;before?:string}}){
 const session=await getAdminSession();
 if(!session)redirect("/admin/login");
 if(session.role!=="super_admin"||!await roleHasPermission(session.role,"roles.manage"))notFound();
 const q=String(searchParams.q||"").trim().slice(0,64);
 const before=/^\d{1,18}$/.test(String(searchParams.before))?String(searchParams.before):null;
 await logAudit(session.adminUserId,"sensitive_view","audit_log","index");
 const suspensions=!before&&!q?await suspensionHistory():[];
 const {rows}=await query<{id:string;action:string;entity:string;actor:string;created_at:Date}>(`SELECT id,action,entity,
 CASE WHEN actor='system' THEN actor ELSE '…'||right(actor,6) END actor,created_at FROM audit_log
 WHERE ($1::bigint IS NULL OR id<$1) AND ($2='' OR strpos(lower(action),lower($2))>0 OR strpos(lower(entity),lower($2))>0)
 ORDER BY id DESC LIMIT 51`,[before,q]);
 return <AdminShell adminEmail={session.email}><h1>Audit trail</h1><p>Recorded events · Identifiers masked · Sensitive payloads excluded</p>
 {!!suspensions.length&&<details className="rv-panel my-4">
   <summary className="cursor-pointer font-semibold">Staff access changes · Latest 50 suspensions</summary>
   {suspensions.map(record=><article className="border-t py-3 text-sm" key={record.id}>
    <b>Staff {record.subject} · {record.previous} → {record.current}</b>
    <p>Scope · {record.scope} · {record.reason}</p>
    <p>Actor {record.actor} · <time>{record.created_at.toISOString()}</time></p>
   </article>)}
 </details>}
 <form className="my-4 flex flex-wrap gap-2"><input className="rounded-xl p-3" placeholder="Action or record type" name="q" defaultValue={q} aria-label="Filter events"/><button className="rv-action">Search</button></form>
 <section className="rv-panel">{!rows.length&&<p>No matching events.</p>}{rows.slice(0,50).map(x=><div key={x.id} className="border-b border-border-soft py-3">
 <b>{x.action}</b> · {x.entity} <p className="text-xs text-text-secondary">#{x.id} · {x.created_at.toISOString()} · Actor {x.actor}</p></div>)}
 {rows.length>50&&<Link className="rv-action" href={"?"+new URLSearchParams({q,before:rows[49].id})}>Older events →</Link>}</section></AdminShell>
}
