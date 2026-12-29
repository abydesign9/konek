import {suspensionHistory,staffReasons} from "@/lib/admin/adminUsers";
import Link from "next/link";
import {notFound,redirect} from "next/navigation";
import {AdminShell} from "@/components/AdminShell";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {query} from "@/lib/db";
import {logAudit} from "@/lib/audit";
import {ExportHistory} from "./ExportHistory";

export const dynamic="force-dynamic";
const scopes=["All","Personal","Business","Staff","Other"];
const titles=["When (UTC)","Scope","Actor","Reference","Action","Reason"];
export default async function Audit({searchParams: searchParamsPromise}:{searchParams: Promise<{q?:string;before?:string;scope?:string}>}){
  const searchParams = await searchParamsPromise;
 const session=await getAdminSession();
 if(!session)redirect("/admin/login");
 if(session.role!=="super_admin"||!await roleHasPermission(session.role,"roles.manage"))notFound();
 const q=String(searchParams.q||"").trim().slice(0,64);
 const scope=scopes.find(s=>s===searchParams.scope)??"All";
 const before=/^\d{1,18}$/.test(String(searchParams.before))?String(searchParams.before):null;
 await logAudit(session.adminUserId,"sensitive_view","audit_log","index",{scope});
 const suspensions=!before&&!q&&["All","Staff"].includes(scope)?await suspensionHistory():[];
 const {rows}=await query<{id:string;action:string;entity:string;actor:string;created_at:Date;scope:string;reason:string}>(`
 WITH events AS (
 SELECT id,action,entity,created_at,
 CASE WHEN actor='system' THEN actor ELSE '…'||right(actor,6) END actor,
 CASE WHEN detail->>'businessId' IS NOT NULL OR entity IN ('business_account','business_books','business_card','business_team_member') THEN 'Business'
 WHEN entity IN ('admin_user','admin_role','audit_log','admin_session') THEN 'Staff'
 WHEN entity IN ('user','user_session','personal_account') THEN 'Personal' ELSE 'Other' END scope,
 CASE WHEN action='admin_user_deactivated' AND detail->>'reason'=ANY($4::text[]) THEN detail->>'reason'
 WHEN entity='business_employee' AND action='business_employee_status_changed' AND detail->>'before' IN ('active','inactive')
 AND detail->>'after' IN ('active','inactive') THEN concat(detail->>'before',' → ',detail->>'after')
 WHEN entity='business_employee' AND jsonb_typeof(detail->'fields')='array' THEN
   (SELECT string_agg(replace(field,'_',' '),', ') FROM jsonb_array_elements_text(detail->'fields') field WHERE field IN ('full_name','network','phone','department'))
 ELSE '—' END reason
 FROM audit_log WHERE ($1::bigint IS NULL OR id<$1))
 SELECT * FROM events WHERE ($3='All' OR scope=$3) AND ($2='' OR strpos(lower(replace(action,'_',' ')),lower(replace($2,'_',' ')))>0
 OR strpos(lower(entity),lower($2))>0 OR id::text=trim(leading '#' from $2) OR strpos(lower(actor),lower($2))>0)
 ORDER BY id DESC LIMIT 51`,[before,q,scope,staffReasons]);
 const visible=rows.slice(0,50).map(x=>[x.created_at.toISOString().slice(0,19).replace("T"," "),x.scope,x.actor,"#"+x.id+" "+(x.entity??""),x.action.replaceAll("_"," "),x.reason]);
 return <AdminShell adminEmail={session.email}>
 <nav className="rv-report-tabs" aria-label="History scope">{scopes.map(s=><Link aria-current={s===scope?"page":undefined} href={"?"+new URLSearchParams({scope:s,q})} key={s}>{s}</Link>)}</nav>
 <header className="rv-control-head"><div><h1>Audit trail</h1><p>Recorded events · {scope} · Identifiers masked</p></div><ExportHistory rows={[titles,...visible]}/></header>
 {!!suspensions.length&&<details className="rv-panel my-4">
   <summary className="cursor-pointer font-semibold">Staff access changes · Latest 50 suspensions</summary>
   {suspensions.map(record=><article className="border-t py-3 text-sm" key={record.id}>
    <b>Staff {record.subject} · {record.previous} → {record.current}</b>
    <p>Scope · {record.scope} · {record.reason}</p>
    <p>Actor {record.actor} · <time>{record.created_at.toISOString()}</time></p>
   </article>)}
 </details>}
 <section className="rv-surface rv-controls"><h2>History</h2>
 <form className="rv-actions"><input type="hidden" name="scope" value={scope}/><input className="flex-1" type="search" placeholder="Search action, record type, actor suffix or event ID" name="q" defaultValue={q} key={q} maxLength={64} aria-label="Search events"/><button className="rv-ctl">Search</button>{(before||q)&&<Link className="rv-ctl" href={"?scope="+scope}>Reset</Link>}</form>
 {!visible.length?<p>No matching events.</p>:<table className="rv-history"><thead><tr>{titles.map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{visible.map(row=><tr key={row[3]}>{row.map((v,i)=><td key={titles[i]} data-title={titles[i]}>{v}</td>)}</tr>)}</tbody></table>}
 {rows.length>50&&<Link className="rv-ctl" href={"?"+new URLSearchParams({q,scope,before:rows[49].id})}>Older events →</Link>}
 <small>Other includes events without a clear account type. Sensitive details are excluded.</small>
 </section></AdminShell>
}
