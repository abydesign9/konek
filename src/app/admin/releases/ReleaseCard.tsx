"use client";
import {useState} from "react";
export default function ReleaseCard({mode,version,service="esim_marketplace"}:{mode:string;version:number;service?:string}) {
  const edu=service.startsWith("education");
  const commerce=["invoices","payroll","invoice_api","education_agents"].includes(service);
  const bulk=service==="business_distributions";
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [proposal,review]=useState<"maintenance"|"emergency">();
  async function pause() {
    if (!proposal||busy||error)return;
    const next=proposal;
    setBusy(true);
    try {
      const res=await fetch("/api/admin/releases",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:next,version,service})});
      if (!res.ok) throw new Error();
      window.location.reload();
    } catch {setError("Could not confirm the change. Refresh before trying again.");setBusy(false);}
  }
  return <section className="mx-auto max-w-2xl p-5 text-indigo">
    {!bulk && !commerce && !edu && <><p className="text-xs font-bold uppercase tracking-widest text-indigo/60">Operations</p>
    <h1 className="mb-5 mt-1 font-heading text-2xl font-bold">Release controls</h1></>}
    <div className="rounded-3xl border border-indigo/10 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-semibold">{commerce?service.replace(/_/g," "):edu?(service==="education"?"School payments":"Lender referrals"):bulk?"Business distributions":"eSIM marketplace"}</h2>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Live sales blocked</span>
      </div>
      <dl className="my-5 divide-y divide-indigo/10 text-sm">
        {[["Order policy",mode],["Live provider approval","Outstanding"],[commerce||edu?"Existing records":bulk?"Batch history":"Existing plans","Accessible"],["Order recovery","Unaffected"]].map(([label,value])=>
          <div key={label} className="flex justify-between gap-3 py-3"><dt>{label}</dt><dd className="font-semibold capitalize">{value}</dd></div>)}
      </dl>
      <p className="mb-4 text-sm text-indigo/70">{commerce?"Pausing stops new instructions. Reconcile existing payments separately.":edu?"Pausing blocks new requests. Existing records and withdrawal of consent stay available.":bulk?"Pausing blocks new batches and recurring distributions. History stays available.":"Pausing stops new orders. Plan history and checks on outstanding orders stay available."}</p>
      {mode==="off" || mode==="emergency" ? <p className="rounded-xl bg-ivory p-3 text-sm">New orders are stopped. Reopening requires an independent release review.</p> :
      proposal?<section className="rounded-2xl bg-slate-50 p-4 text-sm" aria-label="Review a configuration change">
        <h3 className="font-semibold">Review a configuration change</h3>
        <p className="my-2 capitalize">{service.replaceAll("_"," ")} · Version {version}</p>
        <p>{mode} → {proposal==="emergency"?"Emergency stop":"Maintenance"}</p>
        <p className="my-3">New instructions will stop. Existing orders still need reconciliation. Reopening requires a separate release review.</p>
        <div className="rv-actions">
          <button disabled={busy} className="rv-ctl" onClick={()=>review(undefined)}>Cancel</button>
          <button disabled={busy||!!error} className="rv-ctl primary" onClick={pause}>{busy?"Checking…":proposal==="emergency"?"Confirm emergency stop":"Confirm pause"}</button>
        </div>
      </section>:
      <div className="flex flex-wrap gap-3"><button disabled={busy || !!error || mode==="maintenance"} className="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white disabled:opacity-50" onClick={()=>review("maintenance")}>Pause orders</button>
        <button disabled={busy||!!error} className="rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700" onClick={()=>review("emergency")}>Emergency stop</button></div>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  </section>;
}
