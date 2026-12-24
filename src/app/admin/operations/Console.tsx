"use client";
import {useState,useEffect,useRef} from "react";
import {Summary,money} from "@/components/CommerceViews";
type Case={id:string;reference:string;priority:string;state:string;mine:boolean;version:number;next_update:string;due:string;evidence:string;reason:string;partner:string;jurisdiction:string};
type Return={id:string;receipt:string;reason:string;amount:string;independent:boolean;evidence:string;state:string};
type Row=Record<string,string>;
type Data={corrections:{id:string;independent:boolean;reason:string;evidence:string;fee:string;attempt:string}[];risks:Row[];expiries:Row[];at:string;cases:Case[];refunds:Return[];metrics:Row[];balances:Row[];routes:Row[];history:Row[];unsettled:Row[];reviews:Row[];missing:string;canRefund:boolean};
const panel="grid min-w-0 content-start gap-3 rounded-2xl bg-white p-4 shadow-sm";
const field="mt-1 w-full rounded-xl border border-indigo/30 p-3 text-base";
const btn="rounded-xl bg-indigo px-4 py-3 text-white disabled:opacity-50";
const light="rounded-xl bg-emerald-50 px-4 py-3 text-emerald-900";
const next:Record<string,string[]>={open:["assigned"],assigned:["customer","partner","resolved"],customer:["assigned","resolved"],partner:["assigned","resolved"],resolved:["closed","assigned"]};
function Rows({title,rows}:{title:string;rows:Row[]}){
 return <section className={panel}><h2 className="font-bold">{title}</h2>{!rows.length&&<p>No matching records</p>}
 {rows.map((row,i)=><dl key={i} className="border-t py-2">{Object.entries(row).map(([k,v])=><div key={k} className="flex flex-wrap justify-between gap-1"><dt className="capitalize">{k.replace(/_/g," ")}</dt><dd className="break-all">{v??"Unavailable"}</dd></div>)}</dl>)}</section>;
}
export default function Console({areas}:{areas:string[]}){
 const [area,choose]=useState(areas[0]),[d,set]=useState<Data>(),[msg,say]=useState("Loading…"),[busy,lock]=useState(false);
 const [found,show]=useState<Row[]>([]),[reason,why]=useState(""),[evidence,proof]=useState("");
 const [filters,filter]=useState<Record<string,string>>({});
 const generation=useRef(0);
 async function run(action:string,more:Record<string,unknown>={}){
  const seq=++generation.current;
  lock(true);say("Checking access…");
  try{
   const res=await fetch("/api/admin/operations",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({area,action,reason,evidence,...filters,...more})});
   const data=await res.json();
   if(seq!==generation.current)return;
   if(!res.ok)throw Error(data.error);
   if(action==="find")show(data.results);
   else if(action==="export"){
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));a.download="finance-review.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   }else if(action==="view")set(data);
   else{await run("view");return;}
   say("");
  }catch(e){if(seq===generation.current){if(action==="view")set(undefined);say(e instanceof Error?e.message:"Refresh before retrying.");}}
  finally{if(seq===generation.current)lock(false);}
 }
 const initial=useRef(run);
 useEffect(()=>{initial.current("view");},[]);
 const open=d?.cases.filter(x=>x.state!=="closed")??[];
 return <main className="grid gap-4 p-5 text-sm text-indigo">
 <h1 className="font-heading text-2xl font-bold">Case management · Simulation</h1>
 <div className="flex flex-wrap gap-2">{areas.map(a=><button key={a} disabled={busy} className={area===a?btn:light} onClick={()=>{choose(a);set(undefined);show([]);filter({});why("");proof("");run("view",{area:a,product:"",route:"",days:30,currency:"",cohort:""});}}>{a}</button>)}<button className={light} onClick={()=>run("view")}>Refresh</button></div>
 <p role="status">{msg}</p>
 {d&&<><p>As of {new Date(d.at).toLocaleString()} · {d.missing}</p>
 <fieldset disabled={busy} className="grid min-w-0 gap-4 lg:grid-cols-2">
 <section className={panel}><Summary label="OPERATIONS" title="Payment review" amount={open.length+" open cases"} rows={[["Urgent",String(open.filter(x=>x.priority==="urgent").length)],["Waiting for partner",String(open.filter(x=>x.state==="partner").length)]]} detail="Synthetic records only. External feeds unavailable."/>
 <p>Use short reason codes and evidence references only. Never enter contact, account or identity details.</p>
 <label>Reason for action<input className={field} value={reason} onChange={e=>why(e.target.value)}/></label>
 <label>Evidence or communication reference<input className={field} value={evidence} onChange={e=>proof(e.target.value)}/></label>
 {area==="controls"&&<a className={light} href="/admin/releases">Manage release pauses</a>}
 {area==="risk"&&<a className={light} href="/admin/kyc">Review identity queue</a>}
 {area==="partners"&&<a className={light} href="/admin/providers">Provider health and maintenance</a>}</section>
 <form className={panel} onSubmit={e=>{e.preventDefault();run("open",Object.fromEntries(new FormData(e.currentTarget)));}}>
 <h2 className="font-bold">Open a case</h2><label>Record ID<input name="id" required className={field}/></label>
 {Object.entries({priority:["standard","urgent"],partner:["internal","payout","school","issuer"],jurisdiction:["NG","GB"]}).map(([k,values])=><label className="capitalize" key={k}>{k}<select name={k} className={field}>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}
 <button className={btn}>Open with review deadline</button></form>
 {area==="support"&&<><form className={panel} onSubmit={e=>{e.preventDefault();run("find",{search:new FormData(e.currentTarget).get("search")});}}><label>Transaction ID, customer ID or last four phone digits<input name="search" required className={field}/></label><button className={btn}>Search masked records</button></form><Rows title="Transaction timeline" rows={found}/>{found.filter(t=>t.status==="delivered").map(t=><button key={t.id} className={light+" break-all"} onClick={()=>run("receipt",{id:t.id})}>Reissue to original inbox · {t.id}</button>)}</>}
 {area==="risk"&&<><Rows title="Open risk flags" rows={d.risks}/><Rows title="Identity expiry · Next 30 days and overdue" rows={d.expiries}/></>}
 {area==="partners"&&<Rows title="Route performance · 30 days" rows={d.routes}/>}
 {area==="finance"&&<>
 <section className={panel}><h2 className="font-bold">Finance close · Minor units</h2>
 {["product","route","currency"].map(k=><label key={k}>{k}<input className={field} value={filters[k]??""} onChange={e=>filter({...filters,[k]:e.target.value})}/></label>)}
 <label>Days<select className={field} value={filters.days??30} onChange={e=>filter({...filters,days:e.target.value})}>{[1,7,30,90].map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Activity<select className={field} value={filters.cohort??""} onChange={e=>filter({...filters,cohort:e.target.value})}><option value="">All</option><option>first</option><option>repeat</option></select></label>
 <button className={btn} onClick={()=>run("view")}>Apply filters</button><button className={light} onClick={()=>run("export")}>Export audited finance report</button></section>
 <Rows title="Wallet balances · All products" rows={d.balances}/><Rows title="Delivered transactions" rows={d.metrics}/>
 <Rows title="Unconfirmed payroll · NGN kobo" rows={d.unsettled}/><Rows title="Invoice exceptions · USD cents" rows={d.reviews}/>
 {d.canRefund&&<form className={panel} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);run("propose",{id:f.get("id"),destination:"original",amount:Math.round(Number(f.get("amount"))*100)});}}>
 <h2 className="font-bold">Return to original payer</h2><label>Settled receipt ID<input className={field} required name="id"/></label><label>USD amount<input className={field} name="amount" required min=".01" step=".01" type="number"/></label><button className={btn}>Propose refund</button></form>}
 {d.canRefund&&<form className={panel} onSubmit={e=>{e.preventDefault();run("correct",{id:new FormData(e.currentTarget).get("id")});}}>
 <label>Settled payroll attempt ID<input name="id" required className={field}/></label><button className={btn}>Propose returning the original fee</button></form>}
 {d.corrections.map(f=><section key={f.id} className={panel}><strong>Payroll fee correction · {money(f.fee,"NGN")}</strong><p className="break-all">{f.attempt} · {f.reason} · {f.evidence}</p>
 {d.canRefund&&f.independent&&<button className={btn} onClick={()=>run("postCorrection",{id:f.id})}>Credit original company wallet</button>}</section>)}
 {d.refunds.map(r=><section className={panel} key={r.id}><Summary dark label="FINANCE" title="Original payment return" amount={money(r.amount)} rows={[["Reason",r.reason],["Destination","Original payer"]]} detail={r.state==="pending"?"Independent approval required. Verify the receipt and remaining balance.":r.state}/>
 <p className="break-all">{r.receipt} · {r.evidence}</p>
 {r.state==="pending"&&r.independent&&d.canRefund&&<><button className={btn} onClick={()=>run("approve",{id:r.id})}>Approve return</button><button className={light} onClick={()=>run("reject",{id:r.id})}>Reject proposal</button></>}</section>)}</>}
 {d.cases.map(c=><section className={panel} key={c.id}><strong>{c.priority} · {c.state} · {c.jurisdiction} · {c.partner}</strong><p className="break-all">{c.reference}</p><p>{c.reason} · {c.evidence}</p><p>Due {c.due} · Next update {c.next_update}</p>
 {c.mine&&!["closed","resolved"].includes(c.state)&&<button className={light} onClick={()=>run("escalate",{id:c.id,version:c.version})}>Escalate to urgent review</button>}
 {(c.mine||c.state==="open")&&next[c.state]?.map(a=><button key={a} className={light} onClick={()=>run(a,{id:c.id,version:c.version})}>{a==="assigned"?"Assign to me":a==="customer"||a==="partner"?"Wait for "+a:"Mark "+a}</button>)}</section>)}
 <Rows title="Recent access and decisions" rows={d.history}/>
 </fieldset></>}</main>;
}
