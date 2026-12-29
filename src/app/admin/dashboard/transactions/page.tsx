import {DashboardTabs} from "../ui";
import {redirect} from "next/navigation";
import Link from "next/link";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import {AdminShell} from "@/components/AdminShell";
import {SPEND_TYPES,rangeBounds} from "@/lib/admin/metrics";
import {query} from "@/lib/db";
import {txnTypeLabel} from "@/lib/format";
import {cash,period,ranges} from "../Performance";

export const dynamic="force-dynamic";
export default async function Transactions({searchParams: searchParamsPromise}:{searchParams: Promise<Record<string,string|undefined>>}){
  const s = await searchParamsPromise;
 const session=await getAdminSession();
 if(!session)redirect("/admin/login");
 if(!await roleHasPermission(session.role,"reconciliation.view"))redirect("/admin");
 const range=period(s.range),{from,to}=rangeBounds(range);
 const page=Math.min(10000,Math.max(1,parseInt(String(s.page),10)||1));
 const product=SPEND_TYPES.find(x=>x===s.product)||"",status=String(s.status||"").slice(0,40),q=String(s.q||"").trim().slice(0,80);
 const day=/^\d{4}-\d{2}-\d{2}$/.test(String(s.day))?String(s.day):"";
 await logAudit(session.adminUserId,"sensitive_view","transactions","spend",{range,page});
 const {rows}=await query<{id:string;type:string;status:string;amount_minor:string;fee_minor:string;vendor:string|null;created_at:Date;journal_id:string|null;holds:{status:string;amount:string;currency:string;reserved:string;settlement:string|null;release:string|null}[]|null;timeline:{at:string;status:string}[]|null}>(`SELECT id,type,status,amount_minor,fee_minor,vendor,created_at,journal_id,
 (SELECT json_agg(json_build_object('status',r.status,'amount',r.amount_minor::text,'currency',r.currency,'reserved',r.reservation_journal_id,
   'settlement',r.settlement_journal_id,'release',r.release_journal_id) ORDER BY r.created_at) FROM reservations r WHERE r.txn_id=t.id) AS holds,
 (SELECT json_agg(json_build_object('at',e.created_at,'status',e.to_status) ORDER BY e.id) FROM transaction_events e WHERE e.txn_id=t.id) AS timeline
 FROM transactions t WHERE currency='NGN' AND type=ANY($1::text[]) AND created_at>=${from} AND created_at<${to}
 AND ($2='' OR type=$2) AND ($3='' OR status=$3) AND ($4='' OR strpos(id::text,lower($4))>0)
 AND ($5='' OR to_char(created_at,'YYYY-MM-DD')=$5) ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET $6`,[SPEND_TYPES,product,status,q,day,(page-1)*25]);
 const url=(n:number)=>"?"+new URLSearchParams({range,product,status,q,day,page:String(n)});
 return <AdminShell adminEmail={session.email}><h1>Transactions</h1><p className="mb-5">NGN product orders · Latest first · UTC</p>
 <DashboardTabs active="transactions"/><form className="rv-panel mb-5 flex flex-wrap gap-3 text-sm">
 <select aria-label="Period" name="range" defaultValue={range}>{Object.entries(ranges).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
 <select aria-label="Product" name="product" defaultValue={product}><option value="">All products</option>{SPEND_TYPES.map(x=><option key={x} value={x}>{txnTypeLabel(x)}</option>)}</select>
 <select aria-label="Status" name="status" defaultValue={status}><option value="">All statuses</option>{["initiated","pending_vendor","failed","delivered","refunded"].map(x=><option key={x}>{x}</option>)}</select>
 {day&&<label>Day <input type="date" name="day" defaultValue={day}/></label>}
 <input className="min-w-0" name="q" aria-label="Transaction ID" placeholder="Find transaction ID" defaultValue={q}/>
 <button className="rv-action">Apply</button><Link className="rv-action" href="/admin/dashboard/transactions">Clear</Link></form>
 <section className="rv-panel">{!rows.length&&<p>No matching orders. Check the date range and filters.</p>}
 {rows.slice(0,25).map(x=><details key={x.id} className="border-b border-indigo/10 py-4"><summary className="cursor-pointer"><b>{txnTypeLabel(x.type)} · {cash(Number(x.amount_minor))}</b> · {x.status} · {x.created_at.toISOString().slice(0,16).replace("T"," ")}</summary>
 <p className="py-2">Reference {x.id}</p>
 <div className="my-3 break-words rounded-xl bg-indigo/5 p-3">
  <b>Journal and settlement history</b>
  {x.journal_id&&<p>Transaction journal · {x.journal_id}</p>}
  {!x.holds?.length&&<p>No reservation recorded for this order.</p>}
  {x.holds?.map((h,i)=><div key={i} className="mt-2"><p>{h.status} · {h.currency} {(Number(h.amount)/100).toLocaleString("en-NG",{minimumFractionDigits:2})}</p>
   <p>Reservation · {h.reserved}</p>{h.settlement&&<p>Settlement · {h.settlement}</p>}{h.release&&<p>Release · {h.release}</p>}</div>)}
  <small>Internal ledger entries only. Confirm provider settlement separately.</small>
 </div><p>Provider {x.vendor||"—"} · Recorded fee {cash(Number(x.fee_minor))}</p><ol className="mt-2 border-l-2 border-raviion-green pl-4">{x.timeline?.map((event,i)=><li key={i}>{event.status} · {new Date(event.at).toISOString()}</li>)}</ol></details>)}
 <nav className="rv-links mt-4">{page>1&&<Link href={url(page-1)}>Previous</Link>}{rows.length>25&&<Link href={url(page+1)}>Next</Link>}<Link href="/admin">Operations centre</Link></nav></section></AdminShell>
}
