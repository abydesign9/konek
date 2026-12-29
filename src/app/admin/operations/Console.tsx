"use client";
import {useState,useEffect,useRef} from "react";
import {Restriction,Terms,Contribution} from "@/components/Assurance";
import {Summary,money} from "@/components/CommerceViews";
type Case={id:string;reference:string;priority:string;state:string;mine:boolean;version:number;next_update:string;due:string;evidence:string;reason:string;partner:string;jurisdiction:string};
type Return={remaining:string;id:string;receipt:string;reason:string;amount:string;independent:boolean;evidence:string;state:string};
type Row=Record<string,string>;
type Data={payroll?:{id:string;company:string;version:string;evidence:string;legal_name:string;total:string;payments:Row[]}[];cohorts?:Row[];funds?:Row[];evidenceMode?:boolean;products?:Row[];exposure?:Row[];bank?:{opening?:string|null;id:string;file_ref:string;row_no:number;txn:string;amount:string;currency:string;independent:boolean;case_id?:string}[];holds:{id:string;company:string;category:string;restriction:string;review_at:string;independent:boolean;evidence:string}[];
 policies:{effective?:string;minimum?:string;id:string;company:string;service:string;version:number;ceiling:number;fee:number;enabled:boolean;notice:string;state:string;independent:boolean}[];
 verified:number;feeds:Row[];requests:Row[];corrections:{id:string;independent:boolean;reason:string;evidence:string;fee:string;attempt:string}[];risks:Row[];expiries:Row[];at:string;cases:Case[];refunds:Return[];metrics:Row[];balances:Row[];routes:Row[];history:Row[];unsettled:Row[];reviews:Row[];missing:string;canRefund:boolean};
const panel="grid min-w-0 grid-cols-1 content-start gap-3 rounded-2xl bg-white p-4 raviion-card-shadow";
const field="mt-1 min-h-11 w-full min-w-0 rounded-xl border border-indigo/30 p-3 text-base";
const btn="rounded-xl bg-indigo px-4 py-3 text-white disabled:opacity-50";
const light="rounded-xl bg-emerald-50 px-4 py-3 text-emerald-900";
const next:Record<string,string[]>={open:["assigned"],assigned:["customer","partner","resolved"],customer:["assigned","resolved"],partner:["assigned","resolved"],resolved:["closed","assigned"]};
function Rows({title,rows}:{title:string;rows:Row[]}){
 return <section className={panel}><h2 className="text-base font-bold">{title}</h2>{!rows.length&&<p>No matching records</p>}
 {rows.map((row,i)=><dl key={i} className="border-t py-2">{Object.entries(row).map(([k,v])=><div key={k} className="flex flex-wrap justify-between gap-1"><dt className="capitalize">{k.replace(/_/g," ")}</dt><dd className="break-all">{v??"Unavailable"}</dd></div>)}</dl>)}</section>;
}
export default function Console({areas,casesOnly=false}:{areas:string[];casesOnly?:boolean}){
 const [area,choose]=useState(areas[0]),[d,set]=useState<Data>(),[msg,say]=useState("Loading…"),[busy,lock]=useState(false);
 const [found,show]=useState<Row[]>([]),[reason,why]=useState(""),[evidence,proof]=useState("");
 const [filters,filter]=useState<Record<string,string>>({});
 const [memo,review]=useState<{id:string;body:string}>();
 const generation=useRef(0);
 async function run(action:string,more:Record<string,unknown>={}){
  const seq=++generation.current;
  lock(true);say("Checking access…");
  try{
   const res=await fetch(casesOnly?"/api/admin/cases":"/api/admin/operations",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({area,action,reason,evidence,...filters,...more})});
   const data=await res.json();
   if(seq!==generation.current)return;
   if(!res.ok)throw Error(data.error);
   if(action==="reviewPayroll")review({id:data.id,body:data.memo});
   else if(action==="find")show(data.results);
   else if(action==="export"){
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));a.download="finance-review.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   }else if(action==="view")set(data);
   else{why("");proof("");await run("view");return;}
   say("");
  }catch(e){if(seq===generation.current){if(action==="view")set(undefined);say(e instanceof Error?e.message:"Refresh before retrying.");}}
  finally{if(seq===generation.current)lock(false);}
 }
 const initial=useRef(run);
 useEffect(()=>{initial.current("view");},[]);
 const [capture,mode]=useState("recordBankLine");
 const open=d?.cases.filter(x=>!["closed","resolved"].includes(x.state))??[];
 return <div className="grid min-w-0 grid-cols-1 gap-4 text-sm text-indigo">
 <h1 className="font-heading text-2xl font-bold">Case management</h1>
 <div className="flex flex-wrap items-center gap-3">
  <a href="/admin" className={light}>Operations centre</a>
  <button disabled={busy} onClick={()=>run("view")} className={light}>Refresh cases</button>
 </div>
 {casesOnly?<p>Assign, escalate and resolve cases. Changes are logged. Case updates do not move funds.</p>:<p className="rounded-xl bg-amber-50 p-3">Simulation only · Use synthetic records.</p>}
 <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 raviion-card-shadow sm:flex sm:flex-wrap">{areas.map(a=><button key={a} aria-pressed={area===a} disabled={busy} className={(area===a?btn:light)+" capitalize sm:flex-1"} onClick={()=>{choose(a);set(undefined);show([]);filter({});why("");proof("");run("view",{area:a,product:"",route:"",days:30,currency:"",cohort:""});}}>{a}</button>)}<button className={light} onClick={()=>run("view")}>Refresh</button></div>
 <p role="status" className="empty:hidden">{msg}</p>
 {d&&<><p>As of {new Date(d.at).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})+" UTC"} · {d.missing}</p>
 <fieldset disabled={busy} className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
 <section className={panel}><Summary label="OPERATIONS" title={casesOnly?"Case queue":"Payment review"} amount={open.length+" open cases"} rows={[["Urgent",String(open.filter(x=>x.priority==="urgent").length)],["Waiting for partner",String(open.filter(x=>x.state==="partner").length)]]} detail={casesOnly?"Current area · most recent queue review":"Synthetic records only. External feeds unavailable."}/>
 <p>Enter a reason and evidence reference before each change. Use up to 64 letters, digits, spaces, dots, underscores or hyphens. Never enter contact, account or identity details.</p>
 <label>Reason for action<input className={field} value={reason} onChange={e=>why(e.target.value)}/></label>
 <label>Evidence or communication reference<input className={field} value={evidence} onChange={e=>proof(e.target.value)}/></label>
 {area==="controls"&&<a className={light} href="/admin/releases">Manage release pauses</a>}
 {area==="risk"&&<a className={light} href="/admin/kyc">Review identity queue</a>}
 {area==="partners"&&<a className={light} href="/admin/providers">Provider health and maintenance</a>}</section>
 {area==="finance"&&d.exposure&&<section className={panel}>
  <h2 className="text-base font-bold">Settlement exceptions</h2>
  <p>Assigning a case leaves the amount outstanding. Match an independently recorded bank row to resolve it.</p>
  {!d.exposure.length&&<p>No unmatched payouts.</p>}
  {d.exposure.map(x=><Summary key={x.currency} label={x.currency+" · All open payouts"} title="Outstanding" amount={money(x.amount,x.currency)}
   rows={[["Assigned",x.assigned],["Unassigned",x.unassigned]]} detail="All dates · no currency conversion"/>)}
 </section>}
 <form className={panel} onSubmit={e=>{e.preventDefault();run("open",Object.fromEntries(new FormData(e.currentTarget)));}}>
 <h2 className="text-base font-bold">Open a case</h2><label>Record ID<input name="id" required className={field}/></label>
 {Object.entries({priority:["standard","urgent"],partner:["internal","payout","school","issuer"],jurisdiction:["NG","GB"]}).map(([k,values])=><label className="capitalize" key={k}>{k}<select name={k} className={field}>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}
 <button className={btn}>Open with review deadline</button></form>
 {area==="risk"&&<p className="rounded-xl bg-white p-3">For an unknown payout, add the original transaction to a risk case and record the provider enquiry reference. Keep the case open until the original transaction has a confirmed outcome.</p>}
 {!casesOnly&&<>
 {area==="support"&&<><form className={panel} onSubmit={e=>{e.preventDefault();run("find",{search:new FormData(e.currentTarget).get("search")});}}><label>Transaction ID, customer ID or last four phone digits<input name="search" required className={field}/></label><button className={btn}>Search masked records</button></form><Rows title="Transaction timeline" rows={found}/>{found.filter(t=>t.status==="delivered").map(t=><button key={t.id} className={light+" break-all"} onClick={()=>run("receipt",{id:t.id})}>Reissue to original inbox · {t.id}</button>)}</>}
 {area==="risk"&&<><Rows title="Open risk flags" rows={d.risks}/><Rows title="Identity expiry · Next 30 days and overdue" rows={d.expiries}/></>}
 {area==="risk"&&<>
 <form className={panel} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run("restrict",{...Object.fromEntries(f),hours:Number(f.get("hours"))});}}>
 <h2 className="text-base font-bold">Restrict new business activity</h2>
 <label>Workspace ID<input name="company" required className={field}/></label>
 <label>Review area<select name="category" className={field}>{["ownership","sanctions","identity","velocity","limits"].map(t=><option key={t}>{t}</option>)}</select></label>
 <label>Restriction<select name="restriction" className={field}>{["payroll","invoices","all"].map(t=><option key={t}>{t}</option>)}</select></label>
 <label>Review in hours<input required type="number" min={1} max={720} name="hours" defaultValue={24} className={field}/></label>
 <button className={btn}>Apply hold</button></form>
 {d.holds.map(h=><section className={panel} key={h.id}><p className="break-all">Company {h.company} · {h.evidence}</p>
 <Restriction category={h.category} scope={h.restriction} due={h.review_at.slice(0,16).replace("T"," ")+" UTC"} onClick={h.independent?()=>run("releaseHold",{id:h.id}):undefined}/></section>)}</>}
 {area==="controls"&&<>
 <form className={panel} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run("proposePolicy",{...Object.fromEntries(f),enabled:f.has("enabled"),minimum:Math.round(Number(f.get("minimum"))*100),effective:f.get("effective")?new Date(String(f.get("effective"))).toISOString():null,base:Number(f.get("base")),fee:Math.round(Number(f.get("fee"))*100),ceiling:Math.round(Number(f.get("ceiling"))*100),cohort:"internal"});}}>
 <h2 className="text-base font-bold">Propose internal terms</h2>
 <label>Workspace ID<input name="company" className={field} required/></label>
 <label>Programme<select name="service" className={field}><option value="invoices">USD invoices</option><option value="payroll">NGN payroll</option></select></label>
 <label>Current approved version<input name="base" type="number" min="0" defaultValue={0} required className={field}/></label>
 <label>Order ceiling in programme currency<input name="ceiling" type="number" min=".01" step=".01" required className={field}/></label>
 <label>Fee per row · Zero for invoices<input name="fee" type="number" defaultValue="0" min="0" step=".01" required className={field}/></label>
 <label>Minimum fee<input type="number" name="minimum" defaultValue="0" step=".01" min="0" className={field}/></label>
 <label>Effective from · local time<input type="datetime-local" name="effective" className={field}/></label>
 <p>Leave blank to start at approval. The previous version ends when the new version takes effect.</p>
 <label>Customer notice<input name="notice" maxLength={64} required className={field}/></label>
 <label className="py-3"><input type="checkbox" name="enabled"/> Allow new internal orders</label>
 <button className={btn}>Send for independent review</button></form>
 {d.policies.map(p=><section key={p.id} className={panel}><p className="break-all">Company {p.company} · {p.state}</p><Terms {...p}/>
 <p>Minimum fee · {Number(p.minimum||0)/100} · {p.effective?new Date(p.effective).toLocaleString():"At approval"}</p>
 {p.state==="approved"&&<button className={light} onClick={()=>run("proposePolicy",{company:p.company,service:p.service,cohort:"internal",base:Math.max(...d.policies.filter(x=>x.state==="approved"&&x.service===p.service&&x.company===p.company).map(x=>x.version)),fee:Number(p.fee),minimum:Number(p.minimum||0),notice:p.notice,ceiling:Number(p.ceiling),enabled:p.enabled})}>Propose these terms as a new version</button>}
 {p.independent&&p.state==="pending"&&<><button className={btn} onClick={()=>run("approvePolicy",{id:p.id,version:p.version})}>Approve test terms</button><button className={light} onClick={()=>run("rejectPolicy",{id:p.id,version:p.version})}>Reject version</button></>}</section>)}</>}
 {["controls","partners"].includes(area)&&<Rows title="Pending route requests" rows={d.requests}/>}
 {["finance","partners"].includes(area)&&<Rows title="Partner reports · Minor units" rows={d.feeds}/>}
 {area==="partners"&&<><Rows title="Route performance · 30 days" rows={d.routes}/>
 <form className={panel} onSubmit={e=>{e.preventDefault();run("requestRoute",Object.fromEntries(new FormData(e.currentTarget)));}}>
 <label>Route<input className={field} name="route" required/></label><label>Request<select className={field} name="kind"><option value="suspend">Suspension</option><option value="alternative">Alternative review</option></select></label>
 <p>Existing instructions stay with the original provider.</p><button className={btn}>Record request</button></form></>}
 {area==="finance"&&<>
 <section className={panel}><h2 className="text-base font-bold">Finance close · Minor units</h2>
 {["product","route","currency"].map(k=><label key={k}>{k}<input className={field} value={filters[k]??""} onChange={e=>filter({...filters,[k]:e.target.value})}/></label>)}
 <label>Days<select className={field} value={filters.days??30} onChange={e=>filter({...filters,days:e.target.value})}>{[1,7,30,90].map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Activity<select className={field} value={filters.cohort??""} onChange={e=>filter({...filters,cohort:e.target.value})}><option value="">All</option><option>first</option><option>repeat</option></select></label>
 <button className={btn} onClick={()=>run("view")}>Apply filters</button><button className={light} onClick={()=>run("export")}>Export audited finance report</button></section>
 <p>Currently verified customers · {d.verified}</p>
 {d.metrics.map((m,i)=><section key={i} className={panel}><strong>{m.type} · {m.route}</strong><Contribution fees={m.fees} cost={m.provider_cost} loss={m.loss} net={m.net_contribution} currency={m.currency}/></section>)}
 {d.evidenceMode&&<form className={panel} key={capture} onSubmit={ev=>{
   ev.preventDefault();const form=new FormData(ev.currentTarget),values:Record<string,unknown>=Object.fromEntries(form);
   for(const k of ["row","amount","cost","loss","tax","passThrough","refund"])if(k in values)values[k]=Number(values[k]);
   void run(capture,values);
 }}>
 <h2 className="text-base font-bold">Record test evidence</h2>
 <p>Use the reason and evidence reference above. Record costs and refunds in minor units. No settlement or refund will be sent.</p>
 <label>Evidence type<select className={field} value={capture} onChange={e=>mode(e.target.value)}>
 <option value="recordBankLine">Bank statement row</option><option value="reportCosts">Fee and refund report</option></select></label>
 <label>Delivered transaction or confirmed test deposit ID<input required className={field} name="id"/></label>
 {capture==="recordBankLine"?<><label>Bank file row<input className={field} required type="number" min={1} name="row"/></label>
 <label>Currency<input className={field} required name="currency" maxLength={3}/></label><label>Statement amount<input className={field} required type="number" min={1} name="amount"/></label></>:
 <><label>Rate version<input className={field} required name="rate"/></label>
 {Object.entries({cost:"Provider cost",tax:"Tax",passThrough:"Pass-through",loss:"Other loss",refund:"Product refund"}).map(([k,v])=>
  <label key={k}>{v}<input type="number" required min={0} name={k} className={field}/></label>)}</>}
 <button className={btn}>Record evidence</button></form>}
 {d.products&&<Rows title="Product mix · All customer cohorts · minor units" rows={d.products}/>}
 {d.cohorts&&<details className={panel}><summary className="font-semibold">Acquisition and retention</summary>
 <p>Conversion counts first purchases in the signup month. Retention counts those buyers who returned the following month. Grouped by recorded signup channel in Lagos time. Unattributed means no source was recorded. Groups below ten signups are hidden.</p>
 <Rows title="Monthly cohorts" rows={d.cohorts}/></details>}
 {d.funds&&<Rows title="Wallet and payroll liabilities · minor units" rows={d.funds}/>}
 <Rows title="Wallet balances · All products" rows={d.balances}/><Rows title="Delivered transactions" rows={d.metrics}/>
 {d.payroll?.map(p=><section key={p.id} className={panel}>
 <strong>Test payroll · {p.legal_name} · {money(p.total,"NGN")}</strong>
 <p>{p.payments.length} payment lines · Principal {money(String(p.payments.reduce((sum,t)=>sum+Number(t.amount),0)),"NGN")} · Fees {money(String(p.payments.reduce((sum,t)=>sum+Number(t.fee),0)),"NGN")}</p>
 <p className="break-all">{p.evidence} · Version {p.version}</p>
 {p.payments.map(t=><p key={t.ref}>{t.name} · ••{t.last} · {t.ref} · {money(t.amount,"NGN")} + {money(t.fee,"NGN")}</p>)}
 <button disabled={busy} className={light} onClick={()=>run("reviewPayroll",{company:p.company,id:p.id,version:p.version,key:crypto.randomUUID()})}>Review supporting memo</button>
 {memo?.id===p.id&&<form className="grid gap-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);e.currentTarget.reset();review(undefined);void run("approvePayroll",{company:p.company,id:p.id,version:p.version,key:crypto.randomUUID(),reason:f.get("decision"),pin:f.get("pin")});}}>
 <p className="break-words">{memo.body}</p>
 <label>Direct approval reason<input className={field} name="decision" required maxLength={64}/></label>
 <label>Transaction PIN<input className={field} name="pin" required type="password" autoComplete="off" pattern="[0-9]{4}"/></label>
 <button disabled={busy} className={btn}>Approve and reserve {money(p.total,"NGN")}</button></form>}
 </section>)}
 <h2 className="font-bold">Reconciliation · {d.unsettled.length} unresolved payroll lines · {d.bank?.filter(x=>!x.case_id).length??0} unassigned bank lines</h2>
 <Rows title="Unconfirmed payroll · NGN kobo" rows={d.unsettled}/><Rows title="Invoice exceptions · USD cents" rows={d.reviews}/>
 {d.canRefund&&<form className={panel} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run("propose",{id:f.get("id"),destination:"original",amount:Math.round(Number(f.get("amount"))*100)});}}>
 <h2 className="text-base font-bold">Return to original payer</h2><label>Settled receipt ID<input className={field} required name="id"/></label><label>USD amount<input className={field} name="amount" required min=".01" step=".01" type="number"/></label><button className={btn}>Propose refund</button></form>}
 {d.canRefund&&<form className={panel} onSubmit={e=>{e.preventDefault();run("correct",{id:new FormData(e.currentTarget).get("id")});}}>
 <label>Settled payroll attempt ID<input name="id" required className={field}/></label><button className={btn}>Propose returning the original fee</button></form>}
 {d.corrections.map(f=><section key={f.id} className={panel}><strong>Payroll fee correction · {money(f.fee,"NGN")}</strong><p className="break-all">{f.attempt} · {f.reason} · {f.evidence}</p>
 {d.canRefund&&f.independent&&<button className={btn} onClick={()=>run("postCorrection",{id:f.id})}>Credit original company wallet</button>}</section>)}
 {d.refunds.map(r=><section className={panel} key={r.id}><Summary dark label="FINANCE" title="Original payment return" amount={money(r.amount)} rows={[["Reason",r.reason],["Destination","Original payer"]]} detail={r.state==="pending"?"Independent approval required. Verify the receipt and remaining balance.":r.state}/>
 <p className="break-all">{r.receipt} · {r.evidence} · Remaining {money(r.remaining)}</p>
 {r.state==="pending"&&r.independent&&d.canRefund&&<><button className={btn} onClick={()=>run("approve",{id:r.id})}>Approve return</button><button className={light} onClick={()=>run("reject",{id:r.id})}>Reject proposal</button></>}</section>)}</>}
 </>}
 {!d.cases.length&&<p className={panel}>No cases in this queue.</p>}
 {d.cases.map(c=><section className={panel} key={c.id}><strong>{c.priority} · {c.state} · {c.jurisdiction} · {c.partner}</strong><p className="break-all">{c.reference}</p><p>{c.reason} · {c.evidence}</p><p>{c.mine?"Assigned to you":c.state==="open"?"Unassigned":"Assigned to another reviewer"}</p><p>Due {new Date(c.due).toLocaleString("en-GB")} · Next update {new Date(c.next_update).toLocaleString("en-GB")}</p>
 {c.mine&&!["closed","resolved"].includes(c.state)&&<button className={light} onClick={()=>run("escalate",{id:c.id,version:c.version})}>Escalate to urgent review</button>}
 {(c.mine||c.state==="open")&&next[c.state]?.filter(a=>area!=="finance"||c.partner!=="payout"||a!=="resolved"&&!(a==="assigned"&&d.bank?.some(l=>l.case_id===c.id))).map(a=><button key={a} className={light} onClick={()=>run(a,{id:c.id,version:c.version})}>{a==="assigned"?"Assign to me":a==="customer"||a==="partner"?"Wait for "+a:"Mark "+a}</button>)}
 {area==="finance"&&c.partner==="payout"&&d.bank?.filter(l=>l.txn===c.reference).map(l=><div key={l.id} className="rounded-xl border border-indigo/20 p-3">
  <b>{l.file_ref} · Row {l.row_no}</b><p>{money(l.amount,l.currency)} · {l.case_id?"Matched":l.independent?"Independent bank evidence":"Awaiting another officer"}</p>
  {l.opening!=null&&<p>Verified test deposit · Estimated balance {money(l.opening,l.currency)} → {money(Number(l.opening)+Number(l.amount),l.currency)}</p>}
  {c.mine&&d.evidenceMode&&l.independent&&!l.case_id&&["assigned","partner","customer"].includes(c.state)&&
   <button className={btn} onClick={()=>void run("matchSettlement",{id:c.id,version:c.version,line:l.id})}>{l.opening!=null?"Match and post deposit":"Match settlement"}</button>}</div>)}</section>)}
 <Rows title="Recent access and decisions" rows={d.history}/>
 </fieldset></>}</div>;
}
