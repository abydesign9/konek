"use client";
import {useEffect,useState} from "react";
import {scheduleRead} from "@/lib/scheduleRead";
import Link from "next/link";
import {businessFetch} from "@/lib/business/scopedFetch";
import type {PerformanceSummary} from "@/lib/books/performance";
import {currencies,money} from "@/lib/books/math";

const displayDate=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
function Collections({data,invoices,fmt}:{data:PerformanceSummary;invoices:string;fmt:(n:number)=>string}){
 const [selection,select]=useState<number>();
 const groups=data.collections;
 const current=selection??Math.max(0,groups.findIndex(g=>g.count>0));
 const group=groups[current];
 return <section className="rv-surface rv-due my-4" aria-label="Invoice follow-up">
   <div className="rv-spread flex-wrap gap-2"><h2>Invoice follow-up</h2><Link href={invoices}>Invoice register →</Link></div>
   <p className="rv-basis">Unpaid after credits · As of {displayDate.format(Date.parse(data.asOf))} UTC · Includes disputes</p>
   <div className="rv-due-options" role="group" aria-label="Choose a due period">
    {groups.map((g,i)=><button type="button" key={g.label} aria-pressed={current===i} onClick={()=>select(i)}>
      <span>{g.label} · {g.count}</span><strong>{fmt(g.amount)}</strong></button>)}
   </div>
   <div aria-live="polite">
    {!group.count?<p className="rv-basis">{["No overdue invoices.","No unpaid invoices due today.","No unpaid invoices due in the next seven days."][current]}</p>:<>
     {group.rows.map(row=><Link className="rv-due-line" key={row.id} href={invoices+"&invoice="+encodeURIComponent(row.id)}>
       <span><b>{row.customer||row.number}</b><small>{row.number} · Due {displayDate.format(Date.parse(row.due))}</small>{row.disputed&&<span className="rv-dispute-note">Disputed · Review first</span>}</span>
       <strong>{fmt(row.amount)} →</strong>
     </Link>)}
     <Link className="rv-due-more" href={invoices+"&task="+encodeURIComponent(group.label)}>{group.count>5?"View all "+group.count+" invoices":"Open filtered register"} →</Link>
    </>}
   </div>
 </section>;
}

export function BusinessPerformance(){
 const [data,show]=useState<PerformanceSummary>(),[failed,fail]=useState(false),[attempt,retry]=useState(0);
 const [layout,arrange]=useState({metrics:true,breakdown:true,activity:true});
 const [temporary,setTemporary]=useState(false);
 const [filters,set]=useState<{days:number;currency:string;branch:string;key:string}>();
 useEffect(()=>scheduleRead(()=>{
  const scope=document.querySelector<HTMLElement>("[data-business-scope]")?.dataset;
  if(!scope?.workspaceUser||!scope.businessScope)return;
  const key="ravion.performance."+scope.workspaceUser+"."+scope.businessScope;
  let branch="",days=30,currency="NGN";
  try{
   const options=JSON.parse(localStorage.getItem(key+".layout")||"{}");
   arrange({metrics:options?.metrics!==false,breakdown:options?.breakdown!==false,activity:options?.activity!==false});
   branch=localStorage.getItem(key)??"";
   const saved=JSON.parse(localStorage.getItem(key+":"+branch)||"{}");
   if([7,30,90].includes(saved.days))days=saved.days;
   if(currencies.includes(saved.currency))currency=saved.currency;
  }catch{/* Storage is optional. */}
  set({days,currency,branch,key});
 }),[]);
 useEffect(()=>{
  if(!filters)return;
  const {days,currency,branch}=filters;
  const controller=new AbortController();
  const params=new URLSearchParams({view:"performance",days:String(days),currency,branch});
  businessFetch("/api/business/books?"+params,{signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error();
   const summary:PerformanceSummary=await r.json();
   if(controller.signal.aborted)return;
   if(branch&&!summary.branches.includes(branch)){set({...filters,branch:""});return;}
   show(summary);
  }).catch(()=>{if(!controller.signal.aborted)fail(true);});
  return ()=>controller.abort();
 },[attempt,filters]);
 if(failed)return <p className="rv-surface mt-4" role="alert">Business reports unavailable. <button onClick={()=>{fail(false);retry(n=>n+1);}}>Retry</button></p>;
 if(!data||!filters)return <p className="my-5" role="status">Loading business performance…</p>;
 const {days,currency,branch,key}=filters;
 function change(update:Partial<Pick<NonNullable<typeof filters>,"days"|"currency"|"branch">>){
  if(!filters)return;
  const next={...filters,...update};
  try{
   if(update.branch!==undefined){
    const saved=JSON.parse(localStorage.getItem(key+":"+next.branch)||"{}");
    next.days=[7,30,90].includes(saved.days)?saved.days:30;
    next.currency=currencies.includes(saved.currency)?saved.currency:"NGN";
   }
   localStorage.setItem(key,next.branch);
   localStorage.setItem(key+":"+next.branch,JSON.stringify({days:next.days,currency:next.currency}));
  }catch{/* Keep working in private browsing. */}
  show(undefined);set(next);
 }
 function saveLayout(next:typeof layout){
  arrange(next);
  try{localStorage.setItem(key+".layout",JSON.stringify(next));setTemporary(false);}
  catch{setTemporary(true);}
 }
 const {start,t,all,previous,top,recent,delivered}=data;
 const fmt=(amount:number)=>money(amount,currency).replace(/\.00$/,"");
 const href="/business/books?view=Reports&currency="+currency+"&branch="+encodeURIComponent(branch);
 const invoices="/business/books?view=Sales&kind=invoice&currency="+currency+"&branch="+encodeURIComponent(branch);
 const bars:[string,number][]=[["Delivered sales",t.netSales],["Stock and supplier cost",t.stockCost+t.billCost],["Operating expenses",t.expenses],["Earned commission",t.commission]];
 const maximum=Math.max(1,...bars.map(([,n])=>Math.abs(n)));
 const difference=(amount:number,prior:number)=>amount===prior?"No change":(amount>prior?"+":"−")+fmt(Math.abs(amount-prior));
 return <section className="rv-performance">
   <div className="rv-spread"><h2>Business performance</h2><div className="rv-actions">
    {[7,30,90].map(d=><button type="button" className="rv-ctl" aria-pressed={days===d} onClick={()=>change({days:d})} key={d}>{d}D</button>)}
    {data.branches.length>0&&<select className="rv-ctl max-w-full" aria-label="Performance branch" value={branch} onChange={e=>change({branch:e.target.value})}><option value="">All branches</option>{data.branches.map(b=><option key={b}>{b}</option>)}</select>}
    <select className="rv-ctl" aria-label="Performance currency" value={currency} onChange={e=>change({currency:e.target.value})}>{currencies.map(x=><option key={x}>{x}</option>)}</select>
   </div></div>
   <p className="rv-basis">{start} – {data.asOf} · Compared with {data.previousStart} – {data.previousEnd} · {branch||"All branches"}</p>
   <details className="rv-surface my-3" id="personalise">
    <summary className="cursor-pointer text-sm font-semibold">Customise overview</summary>
    <p className="rv-basis" role="status">{temporary?"Storage unavailable. These changes last until you leave.":"Preferences apply to this workspace on this browser. Items needing attention always stay visible."}</p>
    <div className="rv-actions">
    {([["metrics","Sales and expenses"],["breakdown","Costs and receivables"],["activity","Invoices and items"]] as const).map(([id,label])=>
      <label key={id} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={layout[id]} onChange={e=>saveLayout({...layout,[id]:e.target.checked})}/>{label}</label>)}
    <button type="button" className="rv-ctl" onClick={()=>saveLayout({metrics:true,breakdown:true,activity:true})}>Restore defaults</button>
    </div>
   </details>
   <Collections data={data} invoices={invoices} fmt={fmt}/>
   {layout.metrics&&<div className="rv-metrics">
    <Link href={href}>Recognised sales<strong>{fmt(t.netSales)}</strong><small>Before tax · {difference(t.netSales,previous.netSales)}</small></Link>
    <Link href={"/business/books?view=Expenses&currency="+currency+"&branch="+encodeURIComponent(branch)}>Operating expenses<strong>{fmt(t.expenses)}</strong><small>Excludes capital · {difference(t.expenses,previous.expenses)}</small></Link>
    <Link href={href}>Contribution<strong>{fmt(t.contribution)}</strong><small>Est. before payroll · {difference(t.contribution,previous.contribution)}</small></Link>
    <Link href={invoices}>Unpaid invoices<strong>{fmt(all.receivable)}</strong><small>All open items</small></Link>
   </div>}
   <div className="rv-surface my-4">
    <div className="rv-spread"><h2>Needs attention</h2><Link href="/business/books?view=Notifications">All notifications →</Link></div>
    <div className="rv-actions mt-3">
     {([["Overdue",data.overdue],["Partly delivered",data.partial],["Disputed",data.disputed]] as const).map(([task,count])=>
      <Link className="rv-ctl" key={task} href={invoices+"&task="+encodeURIComponent(task)}>{task} · {count} →</Link>)}
    </div>
    <p className="rv-basis">Open work across all dates · {currency}</p>
   </div>
   {layout.breakdown&&<div className="rv-account-grid">
    <div className="rv-surface"><div className="rv-spread"><h2>Where the money goes</h2><Link href={href}>Reports</Link></div>
    {bars.map(([label,n],i)=><div className="rv-bar" key={label}><div className="rv-spread"><span>{label}</span><b>{fmt(n)}</b></div>
      <div><i data-tone={i} style={{width:100*Math.abs(n)/maximum+"%"}}/></div></div>)}
     <p className="rv-basis">By document or expense date from {start}. Missing costs can overstate contribution.</p></div>
    <div className="rv-surface"><div className="rv-spread"><h2>Receivables</h2><Link href={invoices}>Review</Link></div>
     {[["Invoiced",all.invoiced],["Collected",all.received],["Unpaid",all.receivable],["Overdue",all.overdue]].map(([label,n])=>
       <p key={label} className="rv-spread rv-fact"><span>{label}</span><b>{fmt(Number(n))}</b></p>)}
     <p className="rv-basis">All dates · {currency}</p></div>
   </div>}
   {layout.activity&&<div className="rv-account-grid mt-4">
    <section className="rv-surface">
      <div className="rv-spread"><h2>Recent invoices</h2><Link href={invoices}>View invoices →</Link></div>
      {!recent.length&&<p className="rv-basis">No invoices issued during this period.</p>}
      {recent.map(d=><Link href={invoices+"&invoice="+encodeURIComponent(d.id)} key={d.id} className="rv-fact rv-spread"><span><b>{d.customer}</b><br/>{d.number} · {d.issued}</span><strong>{fmt(d.total)}</strong></Link>)}
    </section>
    <section className="rv-surface">
      <div className="rv-spread"><h2>Sales by item</h2><Link href="/business/books?view=Inventory">Inventory →</Link></div>
      {!top.length&&<p className="rv-basis">No delivered items during this period.</p>}
      {top.map(([id,p],i)=><div className="rv-bar" key={id}>
       <div className="rv-spread"><span>{p.label}</span><b>{p.count}</b></div>
       <div><i data-tone={i%4} style={{width:100*p.count/delivered+"%"}}/></div></div>)}
      {top.length>0&&<p className="rv-basis">Number of delivered invoices containing each item.</p>}
    </section>
   </div>}
 </section>;
}
