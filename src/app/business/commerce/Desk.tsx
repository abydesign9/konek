"use client";
import {scheduleRead} from "@/lib/scheduleRead";
import {useEffect,useState,useRef} from "react";
import {Evidence} from "@/components/Assurance";
import {BusinessShell} from "@/components/BusinessShell";
import {businessFetch,workspaceExport} from "@/lib/business/scopedFetch";
import {Invoice,Run,money,type Bill} from "@/components/CommerceViews";
import {header,parsePayroll,type Line} from "@/lib/commerce/rules";
type Data={company:string;billing:{notice:string};payroll:{fee:number;notice:string;ceiling:number};at:string;name:string;role:string;ceiling:number;available:number;accounts:{id:string;name:string;last:string}[];
 invoices:(Bill&{id:string;disputed:boolean;returned:string;lines:Line[];discount:string;tax:string;receipts:{id:string;state:string;amount:string;journal:string;date:string}[]})[];
 runs:{reviewed:boolean;id:string;kind:string;mine:boolean;version:string;reason:string;evidence:string;state:string;total:string;content:{id:string;name:string;last:string;minor:number;fee:number;reference:string}[];results:{id:string;reference:string;state:string;attempt:string;amount:string;fee:string}[]}[]};
const panel="grid min-w-0 grid-cols-1 content-start gap-3 [overflow-wrap:anywhere] rounded-2xl bg-white p-4 raviion-card-shadow sm:p-5";
const field="my-1 min-h-11 w-full min-w-0 rounded-xl border border-indigo/20 p-3 text-base";
const btn="rounded-xl bg-indigo px-4 py-3 text-white disabled:opacity-50";
const soft="rounded-xl bg-emerald-50 px-4 py-3 font-semibold text-emerald-900";
const path="/api/business/commerce";
async function download(company:string,name:string,rows:unknown[][]){
 {
  const logged=await workspaceExport(company,()=>businessFetch(path,{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":crypto.randomUUID()},body:JSON.stringify({action:"export",name})})).catch(()=>undefined);
  if(!logged?.ok){window.alert("Cannot confirm export access.");return;}
 }
 const a=document.createElement("a");
 const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replace(/^([=+@-])/,"'$1").replace(/"/g,'""')+'"').join(",")).join("\r\n");
 a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download=name+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export default function Desk(){
 const [d,set]=useState<Data>(),[msg,say]=useState("Loading workspace…"),[url,link]=useState(""),[tab,choose]=useState("Invoices");
 const [excluded,exclude]=useState<number[]>([]);
 const [csv,file]=useState(""),[pin,secret]=useState(""),[reason,why]=useState(""),[count,lines]=useState(1),[busy,lock]=useState(false);
 const [memo,showMemo]=useState<{id:string;body:string}>();
 const retry=useRef<{key:string;body:string} | undefined>(undefined);
 async function load(){
  const r=await businessFetch(path);if(!r.ok){set(undefined);throw Error("Check your workspace and finance permissions.");}
  set(await r.json());
 }
 useEffect(()=>scheduleRead(()=>{load().then(()=>say("")).catch(e=>say(e.message));}), []);
 async function act(action:string,fields:Record<string,unknown>={}){
  if(busy)return;lock(true);link("");say("Checking…");
  try{
   const body=JSON.stringify({action,...fields});
   if(retry.current?.body!==body)retry.current={key:crypto.randomUUID(),body};
   const res=await businessFetch(path,{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":retry.current.key},body:JSON.stringify({action,...fields,pin}),signal:AbortSignal.timeout(20000)});
   const result=await res.json();if(res.status<500)retry.current=undefined;
   if(!res.ok)throw Error(result.error);
   if(result.memo)showMemo({id:result.id,body:result.memo});
   if(result.token)link(location.origin+"/pay-invoice#"+result.token);
   if(result.path)link(location.origin+result.path);
   await load();say(result.pending?"Awaiting student consent.":result.path?(result.allocation_recorded?"Allocation recorded":"No allocation recorded"):result.replay?"Already saved. Rotate the link if required.":"Saved.");
  }catch(e){say(e instanceof Error?e.message:"Refresh before retrying.");}finally{secret("");lock(false);}
 }
 const prep=d&&["owner","preparer"].includes(d.role),review=d&&["owner","approver"].includes(d.role);
 const selected=csv.trim().split(/\r?\n/).filter((_,i)=>!excluded.includes(i+1)).join("\n");
 let parsed:ReturnType<typeof parsePayroll>|undefined,all:typeof parsed,error="";
 if(csv&&d)try{
  const accounts=d.accounts.map(a=>a.id);
  all=parsePayroll(csv,accounts,d.payroll.fee);
  if(excluded.length<all.rows.length)parsed=parsePayroll(selected,accounts,d.payroll.fee);
 }catch{error="Use the CSV template and 1–200 rows.";}
 return <BusinessShell businessName={d?.name}><div className="mx-auto grid min-w-0 max-w-6xl grid-cols-1 gap-4 text-sm text-indigo">
 <h1 className="font-heading text-2xl font-bold sm:text-3xl">Business payments</h1>
 <p className="rounded-xl bg-amber-50 p-3">Simulation only · No real transfers. Use synthetic beneficiaries and invoices.</p>
 <p role="status" className="empty:hidden">{msg}</p>
 {url&&<label>Copy this private link<input className={field} readOnly value={url} onFocus={e=>e.target.select()}/></label>}
 {d&&<><p>{d.name} · {d.role} · {new Date(d.at).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})+" UTC"} · External feeds unavailable</p>
 <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 raviion-card-shadow sm:grid-cols-4">{["Invoices","Payroll","Controls"].map(t=><button key={t} aria-pressed={t===tab} className={t===tab?btn:soft} onClick={()=>{choose(t);link("");secret("");showMemo(undefined);}}>{t}</button>)}<button className={soft} onClick={()=>load().catch(e=>say(e.message))}>Refresh</button></div>
 <fieldset disabled={busy} className="grid min-w-0 grid-cols-1 gap-5 items-start xl:grid-cols-2">
 {tab==="Invoices"&&<><p className="xl:col-span-2">{d.billing.notice}</p>
 {prep&&<form className={panel} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);
 const cents=(k:string)=>Math.round(Number(f.get(k))*100);
 act("draft",{reference:f.get("reference"),due:new Date(String(f.get("due"))+"T23:59:59Z").toISOString(),currency:"USD",tax:cents("tax"),discount:cents("discount"),lines:Array.from({length:count},(_,i)=>({name:f.get("name"+i),quantity:Number(f.get("qty"+i)),unit:cents("price"+i)}))});}}>
 <h2 className="text-lg font-bold">New USD invoice</h2><label>Reference<input name="reference" required className={field}/></label>
 {Array.from({length:count},(_,i)=><div key={i} className="grid min-w-0 items-end gap-2 sm:grid-cols-2"><label>Item {i+1}<input name={"name"+i} required className={field}/></label>
 <div className="grid grid-cols-2 gap-2"><label>Quantity<input className={field} name={"qty"+i} type="number" required min="1" defaultValue={1}/></label>
 <label>Unit price<input name={"price"+i} className={field} type="number" required min=".01" step=".01"/></label></div></div>)}
 <button className={soft} type="button" disabled={count>=50} onClick={()=>lines(count+1)}>Add line</button>
 <div className="grid grid-cols-2 gap-3">{["discount","tax"].map(k=><label key={k} className="capitalize">{k} · USD<input className={field} name={k} type="number" min="0" step=".01" defaultValue={0}/></label>)}</div>
 <label>Due date · UTC<input className={field} required name="due" type="date"/></label><button className={btn}>Save draft</button></form>}
 <div className={`grid min-w-0 gap-4 ${prep ? "" : "xl:col-span-2"}`}>
 <h2 className="text-lg font-bold">Invoice history · {d.invoices.length}</h2>
 {!d.invoices.length&&<p className={panel}>No invoices yet.</p>}
 {d.invoices.map(i=><section className={panel} key={i.id}><Invoice bill={i}/>
 {i.lines.map((l,j)=><p key={j}>{l.name} · {l.quantity} × {money(l.unit)}</p>)}
 <p>Discount {money(i.discount)} · Tax {money(i.tax)} · Returned {money(i.returned)}</p>
 {i.disputed?<p>Under review · Reminders stopped</p>:prep&&["draft","partial","issued","overdue"].includes(i.state)&&<>
 {i.state!=="overdue"&&<button className={btn} onClick={()=>act(i.state==="draft"?"issue":"rotate",{id:i.id,version:i.version})}>{i.state==="draft"?"Issue private link":"Replace private link"}</button>}
 {!+i.paid&&<button className={soft} onClick={()=>act("cancel",{id:i.id,version:i.version})}>Cancel invoice</button>}
 {i.state!=="draft"&&<button className={soft} onClick={()=>act("dispute",{id:i.id,version:i.version})}>Report dispute</button>}</>}
 {i.receipts.map(r=><p key={r.id} className="break-all">{r.state} · {money(r.amount)} · {r.id}</p>)}
 <button className={soft} onClick={()=>download(d.company,"invoice",[[i.payee,i.reference,i.due,i.state,d.at],["Item","Quantity","USD cents"],...i.lines.map(l=>[l.name,l.quantity,l.unit]),["Discount",i.discount],["Tax",i.tax],["Total",i.total],["Returned",i.returned],["Receipt","Amount cents","State","Journal","Date"],...i.receipts.map(r=>[r.id,r.amount,r.state,r.journal,r.date])])}>Export invoice, receipts and settlements</button></section>)}</div></>}
 {tab==="Payroll"&&<>
 <section className={panel}><h2 className="text-lg font-bold">Cash payments · NGN</h2>
 <dl className="grid gap-3 rounded-xl bg-indigo p-4 text-white sm:grid-cols-2">
   <div><dt className="text-xs">Available</dt><dd className="mt-1 font-bold tabular-nums">{money(d.available,"NGN")}</dd></div>
   <div><dt className="text-xs">Batch limit</dt><dd className="mt-1 font-bold tabular-nums">{money(d.ceiling,"NGN")}</dd></div>
 </dl>
 {prep&&<form className="grid gap-3" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);act("batch",{csv:selected,kind:f.get("kind"),total:parsed?.total,memo:f.get("memo"),evidence:f.get("evidence")});}}>
 <label>Payment type<select name="kind" className={field}><option value="payroll">Payroll</option><option value="contractors">Contractors</option></select></label>
 <button type="button" className={soft} onClick={()=>download(d.company,"beneficiaries",[["Name","Last four","Beneficiary ID"],...d.accounts.map(a=>[a.name,a.last,a.id])])}>Export vendor IDs</button>
 <p className="break-all rounded-xl bg-indigo/5 p-3 text-xs">CSV columns<br/><code>{header}</code></p><label>CSV · Amounts in naira<input className={field} type="file" accept=".csv" onChange={async e=>{const f=e.target.files?.[0];file("");exclude([]);if(f&&f.size<=100000)file(await f.text());else say("Choose a CSV up to 100 KB");}}/></label>
 <p>{error}</p>{all&&<fieldset className="grid gap-2"><legend>Choose payments</legend>
 <button type="button" className={soft} onClick={()=>exclude(excluded.length?[]:all!.rows.map(t=>t.line))}>{excluded.length?"Select all":"Clear selection"}</button>
 {all.rows.map(t=>{
  const a=d.accounts.find(x=>x.id===t.recipient);
  return <label className="break-words p-2" key={t.line}><input type="checkbox" checked={!excluded.includes(t.line)} onChange={e=>exclude(e.target.checked?excluded.filter(n=>n!==t.line):[...excluded,t.line])}/> Line {t.line} · {t.id} · {a?a.name+" ••"+a.last:"Unknown beneficiary"} · {t.reference} · {money(t.minor,"NGN")}</label>;
 })}
 <p role="status">{parsed?.rows.length||0} selected · {excluded.length} excluded · {money(d.payroll.fee,"NGN")} per payment · Total {money(parsed?.total||0,"NGN")}</p>
 {parsed?.rows.filter(t=>t.error).map(t=><p key={t.line}>{t.id} · {t.error}</p>)}</fieldset>}
 <p>{d.payroll.notice} · Programme limit {money(d.payroll.ceiling,"NGN")}</p>
 <label>Supporting memo · Synthetic details only<textarea className={field} name="memo" minLength={12} maxLength={2000} required placeholder="Payroll period, purpose and approval basis"/></label>
 <label>Supporting document reference<input required className={field} name="evidence"/></label>
 <button disabled={!parsed||!!parsed.errors.length||parsed.total>d.available} className={btn}>Submit for independent approval</button></form>}
 {review&&<><label>Decision reason<input className={field} value={reason} onChange={e=>why(e.target.value)}/></label><label>Transaction PIN<input className={field} type="password" autoComplete="off" maxLength={4} value={pin} onChange={e=>secret(e.target.value)}/></label></>}</section>
 <div className="grid min-w-0 gap-4">
 <h2 className="text-lg font-bold">Payment batches · {d.runs.length}</h2>
 {!d.runs.length && <p className={panel}>No payment batches yet.</p>}
 {d.runs.map(b=>{
 const decision={id:b.id,version:b.version,reason};
 return <section className={panel} key={b.id}><Run kind={b.kind} total={b.total} states={b.results.map(r=>r.state)}/>
 <p className="break-all">{b.state} · {b.reason} · {b.evidence} · File {b.version}</p>
 {review&&!b.mine&&["draft","submitted"].includes(b.state)&&<><button className={soft} onClick={()=>act("readMemo",{id:b.id,version:b.version})}>Review supporting memo</button>
 {memo?.id===b.id&&<Evidence reference={b.evidence} body={memo.body}/>}</>}
 {b.content.map(row=>{const a=b.results.find(x=>x.id===row.id);return <div className="border-t py-2" key={row.id}>{row.name} · •{row.last} · {row.reference} · {money(row.minor,"NGN")} + {money(row.fee,"NGN")} · {a?.state||b.state}
 {review&&!b.mine&&a?.state==="failed"&&<button disabled={!b.reviewed||memo?.id!==b.id} className={soft} onClick={()=>act("retry",{...decision,row:row.id,attempt:a.attempt})}>Retry confirmed rejection</button>}</div>;})}
 {review&&!b.mine&&b.state==="draft"&&<><button disabled={!b.reviewed||memo?.id!==b.id} className={btn} onClick={()=>act("approve",decision)}>Approve exact file</button><button className={soft} onClick={()=>act("reject",decision)}>Reject with reason</button></>}
 <button className={soft} onClick={()=>download(d.company,"results",[["Row","Reference","Kobo","Fee","Status","Attempt","As of"],...b.results.map(a=>[a.id,a.reference,a.amount,a.fee,a.state,a.attempt,d.at])])}>Export row results</button></section>;})}</div></>}
 {tab==="Controls"&&<section className={panel}><strong>Workspace controls</strong><p className="break-all">Workspace ID · {d.company}</p><a href="/business/settings">Manage team roles →</a>
 {d.role==="owner"?<><label>Transaction PIN<input className={field} type="password" value={pin} maxLength={4} autoComplete="off" onChange={e=>secret(e.target.value)}/></label>
 {["limit","grant","agent"].map(a=><form key={a} onSubmit={e=>{e.preventDefault();const v=String(new FormData(e.currentTarget).get("value"));act(a,a==="limit"?{amount:Math.round(+v*100)}:a==="grant"?{key:v}:{id:v});}}>
 <label>{a==="limit"?"Batch ceiling in NGN":a==="grant"?"Sandbox key ID · Blank to revoke":"Student invoice ID · Approval required"}<input className={field} name="value"/></label><button className={soft}>{a==="limit"?"Save ceiling":a==="grant"?"Update read-only API access":"Request or check school status"}</button></form>)}
 <p>API and agent programmes require separate approval and start disabled.</p></>:<p>Only owners can set limits and API access.</p>}</section>}
 </fieldset></>}</div></BusinessShell>;
}
