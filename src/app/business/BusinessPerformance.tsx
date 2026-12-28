"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {businessFetch} from "@/lib/business/scopedFetch";
import {type Desk,today} from "@/lib/books/model";
import {report} from "@/lib/books/report";
import {money} from "@/lib/books/math";

export function BusinessPerformance(){
 const [data,show]=useState<Desk>(),[failed,fail]=useState(false),[attempt,retry]=useState(0);
 const [days,range]=useState(30),[currency,choose]=useState("NGN");
 useEffect(()=>{
  const controller=new AbortController();
  businessFetch("/api/business/books",{cache:"no-store",signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error();
   const desk=await r.json();
   if(!controller.signal.aborted)show(desk);
  }).catch(()=>{if(!controller.signal.aborted)fail(true);});
  return ()=>controller.abort();
 },[attempt]);
 if(failed)return <p className="rv-surface mt-4" role="alert">Business reports unavailable. <button onClick={()=>{fail(false);retry(n=>n+1);}}>Retry</button></p>;
 if(!data)return <p className="my-5" role="status">Loading business performance…</p>;
 const start=new Date(Date.parse(today())-(days-1)*86400000).toISOString().slice(0,10);
 const period={...data,documents:data.documents.filter(d=>(d.cost_month||d.issued)>=start&&(d.cost_month||d.issued)<=today())};
 const t=report(period,currency),all=report(data,currency);
 const fmt=(amount:number)=>money(amount,currency).replace(/\.00$/,"");
 const href="/business/books?view=Reports&currency="+currency;
 const invoices="/business/books?view=Sales&kind=invoice&currency="+currency;
 const bars:[string,number][]=[["Delivered sales",t.netSales],["Stock and supplier cost",t.stockCost+t.billCost],["Operating expenses",t.expenses],["Earned commission",t.commission]];
 const maximum=Math.max(1,...bars.map(([,n])=>Math.abs(n)));
 const delivered=period.documents.filter(d=>d.currency===currency&&d.kind==="invoice"&&d.state==="issued"&&d.delivery==="delivered");
 const products=new Map<string,{label:string;count:number}>();
 for(const invoice of delivered){
   const seen=new Set<string>();
   for(const l of invoice.body.lines){
     const id=l.item||l.name;
     if(!id||seen.has(id))continue;
     seen.add(id);
     const prior=products.get(id);
     products.set(id,{label:l.name||"Unnamed item",count:(prior?.count??0)+1});
   }
 }
 const top=Array.from(products.entries()).sort((a,b)=>b[1].count-a[1].count).slice(0,5);
 const recent=period.documents.filter(d=>d.currency===currency&&d.kind==="invoice"&&d.state==="issued")
   .sort((a,b)=>b.issued.localeCompare(a.issued)||b.number.localeCompare(a.number)).slice(0,5);
 return <section className="rv-performance">
   <div className="rv-spread"><h2>Business performance</h2><div className="rv-actions">
    {[7,30,90].map(d=><button type="button" className="rv-ctl" aria-pressed={days===d} onClick={()=>range(d)} key={d}>{d}D</button>)}
    <select className="rv-ctl" aria-label="Performance currency" value={currency} onChange={e=>choose(e.target.value)}>{["NGN","USD","EUR","GBP"].map(x=><option key={x}>{x}</option>)}</select>
   </div></div>
   <div className="rv-metrics">
    <Link href={href}>Recognised sales<strong>{fmt(t.netSales)}</strong><small>Delivered · before tax</small></Link>
    <Link href={"/business/books?view=Expenses&currency="+currency}>Operating expenses<strong>{fmt(t.expenses)}</strong><small>Approved · excluding capital</small></Link>
    <Link href={href}>Contribution<strong>{fmt(t.contribution)}</strong><small>Before payroll · estimated</small></Link>
    <Link href={invoices}>Unpaid invoices<strong>{fmt(all.receivable)}</strong><small>All open items</small></Link>
   </div>
   <div className="rv-account-grid">
    <div className="rv-surface"><div className="rv-spread"><h2>Where the money goes</h2><Link href={href}>Reports</Link></div>
    {bars.map(([label,n],i)=><div className="rv-bar" key={label}><div className="rv-spread"><span>{label}</span><b>{fmt(n)}</b></div>
      <div><i data-tone={i} style={{width:100*Math.abs(n)/maximum+"%"}}/></div></div>)}
     <p className="rv-basis">By document or expense date from {start}. Missing costs can overstate contribution.</p></div>
    <div className="rv-surface"><div className="rv-spread"><h2>Receivables</h2><Link href={invoices}>Review</Link></div>
     {[["Invoiced",all.invoiced],["Collected",all.received],["Unpaid",all.receivable],["Overdue",all.overdue]].map(([label,n])=>
       <p key={label} className="rv-spread rv-fact"><span>{label}</span><b>{fmt(Number(n))}</b></p>)}
     <p className="rv-basis">All dates · {currency}</p></div>
   </div>
   <div className="rv-account-grid mt-4">
    <section className="rv-surface">
      <div className="rv-spread"><h2>Recent invoices</h2><Link href={invoices}>View invoices →</Link></div>
      {!recent.length&&<p className="rv-basis">No invoices issued during this period.</p>}
      {recent.map(d=><div key={d.id} className="rv-fact rv-spread"><span><b>{d.body.contact}</b><br/>{d.number} · {d.issued}</span><strong>{fmt(d.total)}</strong></div>)}
    </section>
    <section className="rv-surface">
      <div className="rv-spread"><h2>Sales by item</h2><Link href="/business/books?view=Inventory">Inventory →</Link></div>
      {!top.length&&<p className="rv-basis">No delivered items during this period.</p>}
      {top.map(([id,p],i)=><div className="rv-bar" key={id}>
       <div className="rv-spread"><span>{p.label}</span><b>{p.count}</b></div>
       <div><i data-tone={i%4} style={{width:100*p.count/delivered.length+"%"}}/></div></div>)}
      {top.length>0&&<p className="rv-basis">Number of delivered invoices containing each item.</p>}
    </section>
   </div>
 </section>;
}
