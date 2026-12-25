"use client";
import { useState } from "react";

type Summary = {
  creditRef?:string;
  remainingMinor:number; totalMinor:number; currency:string; business:boolean;
  pending:null | {id:string; amountMinor:number; destination:string; reason:string; evidence:string; canApprove:boolean; nextUpdate:string};
};
const reasons:Record<string,string>={duplicate:"Duplicate charge",service_failure:"Service failure",provider_return:"Provider return",dispute:"Dispute"};
const money=(minor:number,currency:string)=>new Intl.NumberFormat("en-NG",{style:"currency",currency}).format(minor/100);
const field="block w-full mt-1 rounded-xl border border-indigo/20 bg-white p-3 text-sm text-indigo";

export function RefundReview({summary,busy,submit,close}:{summary:Summary;busy:boolean;submit:(data:object)=>void;close:()=>void}) {
  const {remainingMinor,totalMinor,currency,business,pending}=summary;
  const [destination,setDestination]=useState("wallet");
  const destinations:Record<string,string>={wallet:business?"Original business wallet":"Original personal wallet",external_refund:"Confirmed external refund",chargeback:"Confirmed chargeback"};
  return <section aria-label="Refund review" className="mt-4 rounded-2xl border border-indigo/10 bg-ivory p-4 text-indigo">
    <div className="flex items-center justify-between gap-3">
      <h3 className="font-heading text-base font-semibold">{pending?"Review refund":"Request a refund"}</h3>
      <button type="button" className="text-xs underline" onClick={close}>Close</button>
    </div>
    <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-indigo p-4 text-white">
      <div><p className="text-xs opacity-80">Original amount</p><strong className="break-words">{money(totalMinor,currency)}</strong></div>
      <div><p className="text-xs opacity-80">Refundable balance</p><strong className="break-words">{money(remainingMinor,currency)}</strong></div>
    </div>
    {pending ? <div className="mt-4 space-y-3 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Awaiting independent approval</p>
      <p className="font-heading text-2xl font-semibold">{money(pending.amountMinor,currency)}</p>
      <p>{destinations[pending.destination]} · {reasons[pending.reason]}</p>
      <p className="break-all">Evidence · {pending.evidence}</p>
      <p>Next review due {new Date(pending.nextUpdate).toLocaleString("en-GB",{timeZone:"Africa/Lagos"})} WAT</p>
      <p>Remaining after approval · {money(remainingMinor-pending.amountMinor,currency)}</p>
      {pending.canApprove ? <button type="button" disabled={busy} onClick={()=>submit({action:"approve",caseId:pending.id})}
        className="w-full rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
        {pending.destination==="wallet"?"Approve wallet credit":"Record confirmed return without wallet credit"}</button>
        : <p>A different finance administrator must approve this request.</p>}
    </div> : summary.creditRef ? <div className="mt-4 space-y-3 text-sm">
      <p>Cancelled eSIM · supplier credit confirmed</p><p className="break-all">{summary.creditRef}</p>
      <button disabled={busy} className="w-full rounded-xl bg-indigo p-3 text-white" onClick={()=>submit({action:"request",
        amountMinor:remainingMinor,destination:"wallet",reason:"provider_return",evidence:summary.creditRef})}>Request full wallet refund</button>
    </div> : <form className="mt-4 space-y-3 text-sm" onSubmit={event=>{
      event.preventDefault();
      const data=new FormData(event.currentTarget);
      const [whole,fraction=""]=String(data.get("amount")).split(".");
      submit({action:"request",amountMinor:Number(whole+fraction.padEnd(2,"0")),destination,reason:data.get("reason"),evidence:data.get("evidence")});
    }}>
      <label className="block">Amount ({currency})<input className={field} name="amount" inputMode="decimal" required pattern="[0-9]+([.][0-9]{1,2})?" placeholder="0.00"/></label>
      <label className="block">Destination<select className={field} value={destination} onChange={e=>setDestination(e.target.value)}>
        {Object.entries(destinations).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label className="block">Reason<select name="reason" className={field} required defaultValue=""><option value="" disabled>Choose a reason</option>
        {Object.entries(reasons).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      <label className="block">Evidence reference<input name="evidence" className={field} required minLength={6} maxLength={100} placeholder={destination==="wallet"?"Support case ID":"Verified provider event ID"}/></label>
      <p className="text-xs text-indigo/70">{destination==="wallet"?"Use a case ID only. Leave out names, card details and bank information.":"Requires a matching verified return. No wallet credit will be issued."}</p>
      <button disabled={busy} className="w-full rounded-xl bg-indigo p-3 font-semibold text-white disabled:opacity-50">Send for independent approval</button>
    </form>}
  </section>;
}

export default function RefundPanel({txnId,onDone}:{txnId:string;onDone:(text:string)=>void}) {
  const [summary,setSummary]=useState<Summary|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function send(body:object) {
    setBusy(true); setError("");
    try {
      const call=async (input:object)=>{
        const res=await fetch("/api/admin/refund/"+txnId,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});
        const data=await res.json();
        if (!res.ok) throw new Error(data.error||"Review unavailable");
        return data;
      };
      const result=await call(body);
      if ("journalId" in result) {
        setSummary(null);
        onDone((result.journalId?"Wallet credit posted. ":"External return recorded. No wallet credit issued. ")+"Remaining: "+money(result.remainingMinor,result.currency));
      } else setSummary("caseId" in result ? await call({action:"inspect"}) : result);
    } catch (e) {setError(e instanceof Error?e.message:"Refresh before retrying.");}
    finally {setBusy(false);}
  }
  return <div className="w-full">
    {!summary && <button disabled={busy} onClick={()=>send({action:"inspect"})} className="text-xs font-semibold text-red-700 underline">Request or review refund</button>}
    {summary && <RefundReview summary={summary} busy={busy} submit={send} close={()=>{setSummary(null);setError("");}}/>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </div>;
}
