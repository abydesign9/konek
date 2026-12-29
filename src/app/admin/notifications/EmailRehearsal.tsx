"use client";

import {scheduleRead} from "@/lib/scheduleRead";
import {useEffect,useState} from "react";
import {Card} from "@/components/adminUi";

type Run={id:string;title:string;fee_minor:number;budget_minor:string;reviewed_count:number;due:string;state:string};
type Audience={total:number;recipients:number;excluded:number;key:string;runs:Run[]};
const endpoint="/api/admin/notifications/rehearsals";
const money=(minor:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",minimumFractionDigits:0}).format(minor/100);
const minor=(n:string)=>/^[0-9]{1,10}(?:\.[0-9]{1,2})?$/.test(n)?Math.round(Number(n)*100):0;
const field="mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-border-soft px-3 py-2 text-sm text-indigo";
const button="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white disabled:opacity-40";

export function EmailRehearsal(){
 const [audience,setAudience]=useState<Audience|null>(null);
 const [title,setTitle]=useState(""),[price,setPrice]=useState(""),[cap,setCap]=useState(""),[time,setTime]=useState("");
 const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 async function refresh(){
   try{
     const res=await fetch(endpoint,{cache:"no-store"});
     setAudience(res.ok?await res.json():null);
   }catch{setAudience(null);}
 }
 useEffect(()=>scheduleRead(()=>{void refresh();}), []);
 if(!audience)return null;
 const cost=minor(price)*audience.recipients;
 const budget=minor(cap);
 const valid=Number.isSafeInteger(cost)&&cost>0&&cost<=budget;
 async function submit(action:string,id?:string){
   if(!audience||busy)return;
   setBusy(true);
   try{
     const data=action==="schedule"?{action,title,fee:minor(price),budget,key:audience.key,due:time+":00+01:00"}:{action,id};
     const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
     const result=await res.json();
     setNotice(res.ok?(action==="schedule"?"Test scheduled.":action==="cancel"?"Test cancelled.":"Simulation complete. No email was sent."):result.error||"Review the schedule.");
     if(res.ok&&action==="schedule"){setTitle("");setTime("");}
     await refresh();
   }catch{setNotice("Could not confirm the change. Refresh the test list.");}
   finally{setBusy(false);}
 }
 return <Card title="Returning customers" className="mb-5">
   <p className="mb-4 text-sm text-text-secondary">Email simulation only. Customers need two completed purchases, a verified email and marketing consent. No messages leave this workspace.</p>
   <div className="grid gap-2 sm:grid-cols-3">
    {[["Returning",audience.total],["Excluded",audience.excluded],["Can receive email",audience.recipients]].map(([label,count])=>
      <div className="rounded-xl bg-indigo/5 p-3" key={label}><p className="text-xs text-text-secondary">{label}</p><strong className="text-xl text-indigo">{count}</strong></div>)}
   </div>
   <form onSubmit={e=>{e.preventDefault();void submit("schedule");}}>
    <div className="my-4 grid gap-3 text-xs text-text-secondary sm:grid-cols-2">
     <label className="min-w-0">Campaign name<input required className={field} maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></label>
     <label className="min-w-0">Send time in Lagos (WAT)<input required className={field} type="datetime-local" value={time} onChange={e=>setTime(e.target.value)}/></label>
     <label>Cost per email (₦)<input required className={field} inputMode="decimal" value={price} onChange={e=>setPrice(e.target.value)}/></label>
     <label>Maximum spend (₦)<input required className={field} inputMode="decimal" value={cap} onChange={e=>setCap(e.target.value)}/></label>
    </div>
    <div className="flex flex-wrap items-center gap-3">
     <button className={button} disabled={!valid||busy||!title.trim()||!time}>Schedule test</button>
     <span role="status" className="text-sm">{cost&&budget?(valid?money(cost)+" of "+money(budget)+" budget":"Over budget. Review the cost and audience."):"Enter a price and budget."}</span>
     <button type="button" disabled={busy} onClick={refresh} className="p-2 text-sm font-semibold text-indigo">Refresh audience</button>
    </div>
   </form>
   {notice&&<p role="status" className="mt-3 text-sm">{notice}</p>}
   {audience.runs.map(r=><div key={r.id} className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm">
    <div className="min-w-0 break-words"><b>{r.title} · {r.state}</b>
     <p>{new Date(r.due).toLocaleString("en-GB",{timeZone:"Africa/Lagos",dateStyle:"medium",timeStyle:"short"})} WAT · {r.reviewed_count} recipients · {money(r.fee_minor*r.reviewed_count)}</p></div>
    {r.state==="scheduled"&&<div className="flex flex-wrap gap-2">
      <button className={button} disabled={busy} onClick={()=>submit("simulate",r.id)}>Simulate when due</button>
      <button className="p-2 text-sm font-semibold text-indigo" disabled={busy} onClick={()=>submit("cancel",r.id)}>Cancel test</button>
    </div>}
   </div>)}
 </Card>;
}
