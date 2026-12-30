"use client";
import { businessFetch, downloadBusinessFile } from "@/lib/business/scopedFetch";

import { useEffect, useState } from "react";
import {dateWindow,reviewStatement} from "@/lib/business/statementReview";
import {useSearchParams} from "next/navigation";
import { BusinessShell } from "@/components/BusinessShell";

interface Reports {
  canReadStatement:boolean;
  monthMinor: number;
  allTimeMinor: number;
  batchCount: number;
  byPurpose: { purpose: string; amount_minor: string; items: string }[];
  byService: { service_type: string; delivered: string; failed: string; amount_minor: string }[];
}

function naira(minor: number | string) {
  return `₦${(Number(minor) / 100).toLocaleString()}`;
}

export function ReportsClient() {
  const requestedCurrency=useSearchParams().get("currency")||"NGN";
  const [businessName, setBusinessName] = useState<string | undefined>();
  const [reports, setReports] = useState<Reports | null>(null);

  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    businessFetch("/api/business/me")
      .then((r) => r.json())
      .then((d) => setBusinessName(d.business?.legal_name)).catch(()=>setBusinessName(undefined));
    businessFetch("/api/business/reports")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d ? setReports(d) : setUnavailable(true))
      .catch(() => setUnavailable(true));
  }, []);

  const deliveredTotal = reports?.byService.reduce((s, r) => s + Number(r.delivered), 0) ?? 0;
  const failedTotal = reports?.byService.reduce((s, r) => s + Number(r.failed), 0) ?? 0;
  const successRate = deliveredTotal + failedTotal > 0 ? (deliveredTotal / (deliveredTotal + failedTotal)) * 100 : null;
  const serviceTotal = reports?.byService.reduce((sum, row) => sum + Number(row.amount_minor), 0) ?? 0;

  return (
    <BusinessShell businessName={businessName}>
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Reports</h1>
            <p className="mt-1 text-sm text-text-secondary">Connectivity spend across every distribution.</p>
          </div>
          <button type="button" onClick={()=>downloadBusinessFile("/api/business/reports/export")} className="min-h-11 rounded-xl border border-border-soft bg-white px-4 py-2 text-sm font-semibold text-indigo hover:bg-hover-tint">
            Export distributions · CSV
          </button>
        </div>

        {!reports ? <p role="status" className="mt-5 rounded-2xl bg-white p-5 text-indigo">{unavailable ? "Reports unavailable. Reload to try again." : "Loading reports…"}</p> : <>
        {reports.canReadStatement&&<Statement key={requestedCurrency} initialCurrency={requestedCurrency} company={businessName}/>}
        <h2 className="mt-6 font-heading font-bold">Benefit spend</h2>
        <p className="text-sm">Batch totals include submitted amounts. Spend by service counts delivered items only.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="raviion-card-shadow rounded-2xl bg-white p-5">
            <p className="break-words font-heading text-xl tabular-nums font-bold text-indigo">{naira(reports?.monthMinor ?? 0)}</p>
            <p className="mt-1 text-sm text-text-secondary">This month</p>
          </div>
          <div className="raviion-card-shadow rounded-2xl bg-white p-5">
            <p className="break-words font-heading text-xl tabular-nums font-bold text-indigo">{naira(reports?.allTimeMinor ?? 0)}</p>
            <p className="mt-1 text-sm text-text-secondary">All time · {reports?.batchCount ?? 0} distributions</p>
          </div>
          <div className="raviion-card-shadow rounded-2xl bg-white p-5">
            <p className="break-words font-heading text-xl tabular-nums font-bold text-indigo">{successRate === null ? "No deliveries" : successRate.toFixed(1)+"%"}</p>
            <p className="mt-1 text-sm text-text-secondary">Distribution success</p>
          </div>
        </div>

        <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
        <section className="min-w-0 rounded-2xl bg-white p-5 raviion-card-shadow">
        <h2 className="font-heading text-base font-bold text-indigo">Spend by service</h2>
        <div className="mt-3 divide-y divide-border-soft">
          {(reports?.byService.length ?? 0) === 0 && (
            <p className="px-5 py-8 text-center text-sm text-text-secondary">No spend recorded yet.</p>
          )}
          {reports?.byService.map((s) => (
            <div key={s.service_type} className="flex flex-wrap items-center justify-between gap-2 break-words py-4">
              <span className="text-sm min-w-0 max-w-full font-medium capitalize text-indigo">{s.service_type ?? "Unknown"}</span>
              <span className="text-sm text-text-secondary">
                {naira(s.amount_minor)}
              </span>
              <div aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-indigo/5">
                <div className="h-full rounded-full bg-indigo" style={{width: serviceTotal > 0 ? 100 * Number(s.amount_minor) / serviceTotal + "%" : "0%"}} />
              </div>
              <span className="text-xs text-text-secondary">
                {s.delivered} delivered · {s.failed} failed
              </span>
            </div>
          ))}
        </div>

        </section>
        <section className="min-w-0 rounded-2xl bg-white p-5 raviion-card-shadow">
        <h2 className="font-heading text-base font-bold text-indigo">By distribution name</h2>
        <div className="mt-3 divide-y divide-border-soft">
          {(reports?.byPurpose.length ?? 0) === 0 && (
            <p className="px-5 py-8 text-center text-sm text-text-secondary">No distributions yet.</p>
          )}
          {reports?.byPurpose.map((p) => (
            <div key={p.purpose} className="flex flex-wrap items-center justify-between gap-2 break-words py-4">
              <span className="text-sm min-w-0 max-w-full font-medium text-indigo">{p.purpose}</span>
              <span className="text-sm text-text-secondary">
                {p.items} items · {naira(p.amount_minor)}
              </span>
            </div>
          ))}
        </div>
        </section>
        </div>
        </>}
      </div>
    </BusinessShell>
  );
}

function Statement({company,initialCurrency}:{company?:string;initialCurrency:string}){
  const [format,selectFormat]=useState("csv"),[include,selectEntries]=useState("all");
  const today=new Date().toISOString().slice(0,10);
  const [currency,choose]=useState(["NGN","USD","EUR","GBP"].includes(initialCurrency)?initialCurrency:"NGN"),[from,start]=useState(today.slice(0,8)+"01"),[to,end]=useState(today);
  const [waiting,wait]=useState(false),[message,say]=useState("");
  type Result={opening:string;closing:string;entries:{at:string;reference:string;amount:string;kind:string;balance:string}[]};
  const [data,set]=useState<Result>();
  const [limit,display]=useState(5);
  const [period,pickPeriod]=useState("This month");
  const review=data&&reviewStatement(data);
  const path="/api/business/reports?"+new URLSearchParams({view:"statement",currency,from,to});
  const money=(raw:string)=>{
    const amount=BigInt(raw),n=amount<0n?-amount:amount;
    return (amount<0n?"−":"")+currency+" "+(n/100n).toLocaleString("en-NG")+"."+String(n%100n).padStart(2,"0");
  };
  async function preview(){
    if(waiting)return;
    wait(true);set(undefined);display(5);say("");
    try{
      const response=await businessFetch(path);
      if(!response.ok){say(response.status===422?"Over 1,000 entries. Choose a shorter period.":response.status===400?"Select up to 93 days.":"Check your workspace and finance access.");return;}
      set(await response.json());
    }catch{say("Could not load this statement. Please retry.");}
    finally{wait(false);}
  }
  const entries=data?.entries.filter(row=>include==="all"||(include==="in"?BigInt(row.amount)>0n:BigInt(row.amount)<0n))??[];
  return <section className="rv-surface my-5" id="statement">
    <h2 className="font-heading font-bold">Account statement</h2>
    <p className="my-2 text-sm">Business wallet entries · UTC dates · up to 93 days</p>
    <div className="rv-actions mb-3" role="group" aria-label="Statement period">
     {["Last 7 days","Last 30 days","This month","Last month"].map(label=>{
       const range=dateWindow(today,label);
       return <button type="button" className="rv-ctl" key={label} disabled={waiting} aria-pressed={period===label&&from===range.from&&to===range.to}
         onClick={()=>{pickPeriod(label);start(range.from);end(range.to);set(undefined);say("");}}>{label}</button>;
     })}
    </div>
    <form onSubmit={e=>{e.preventDefault();void preview();}} onChange={()=>{set(undefined);say("");}}>
      <fieldset disabled={waiting} className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid">Currency<select className="rv-ctl" value={currency} onChange={e=>choose(e.target.value)}>{["NGN","USD","EUR","GBP"].map(c=><option key={c}>{c}</option>)}</select></label>
        <label className="grid">From<input className="rv-ctl min-w-0" type="date" value={from} required max={today} onChange={e=>{pickPeriod("");start(e.target.value);}}/></label>
        <label className="grid">Through<input className="rv-ctl min-w-0" type="date" min={from} max={today} value={to} required onChange={e=>{pickPeriod("");end(e.target.value);}}/></label>
        <label className="grid">Format<select className="rv-ctl" value={format} onChange={e=>{selectFormat(e.target.value);selectEntries("all");}}>
          <option value="csv">CSV</option><option value="pdf">Print / PDF</option></select></label>
        {format==="pdf"&&<label className="grid">Include<select className="rv-ctl" value={include} onChange={e=>selectEntries(e.target.value)}>
          <option value="all">All entries</option><option value="in">Credits only</option><option value="out">Debits only</option></select></label>}
        <button className="rv-ctl primary self-end">{waiting?"Loading…":"Preview statement"}</button>
      </fieldset>
    </form>
    {message&&<p role="alert" className="my-3">{message}</p>}
    {review&&!review.valid&&<p role="alert">The running balance does not match the entries. Refresh the statement or contact Business support before using it.</p>}
    {data&&review?.valid&&<div className="mt-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-3 my-3">{[["Money in",review.credits],["Money out",review.debits],["Net change",review.net]].map(([label,value])=><div key={label} className="rounded-xl border p-3 break-words">{label}<b className="block mt-1">{money(value)}</b></div>)}</div>
      <p className="my-2 text-xs">Totals include every entry in this period. Running balances checked.</p>
      <div className="rv-spread"><strong>Opening · {money(data.opening)}</strong><strong>Closing · {money(data.closing)}</strong></div>
      <p className="my-2" role="status">Showing {Math.min(entries.length,limit)} of {entries.length} matching entries · Newest first</p>
      {entries.slice(-limit).reverse().map((row,i)=><div key={i} className="border-t py-3">
        <div className="rv-spread"><span>{row.kind.replaceAll("_"," ")} · {row.at.slice(0,10)}</span><strong>{money(row.amount)}</strong></div>
        <p className="break-all text-xs">{row.reference} · Balance {money(row.balance)}</p>
      </div>)}
      {entries.length>limit&&<button type="button" className="rv-ctl" onClick={()=>display(n=>n+20)}>Show older entries</button>}
      {format==="pdf"?<>
        <button className="rv-ctl primary" onClick={()=>window.print()}>Print or save PDF</button>
        <p className="mt-2 text-xs">Print includes every matching entry. Balances reflect all movements for the period.</p>
        <article id="wallet-print" className="hidden">
          <h1>Business wallet statement · {currency}</h1>
          <p>{company} · {from} to {to} UTC · {include==="all"?"All entries":include==="in"?"Credits only":"Debits only"}</p>
          <p>Opening · {money(data.opening)} · Closing · {money(data.closing)}</p>
          <p>Balances include all movements. {entries.length} matching entries.</p>
          {entries.map((row,i)=><div key={i} className="break-inside-avoid border-t py-2">
            <p>{row.at} · {row.kind} · {row.reference}</p>
            <strong>{money(row.amount)} · Balance {money(row.balance)}</strong>
          </div>)}
        </article>
      </>:<><button className="rv-ctl" onClick={()=>void downloadBusinessFile(path+"&format=csv")}>Download current statement · CSV</button>
      <p className="mt-2 text-xs">The download refreshes the selected period and includes all entries in minor units.</p></>}
    </div>}
  </section>;
}
