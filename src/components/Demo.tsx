"use client";

import {useRef,useState} from "react";
import {actions,groups,options,price,ready,type Area,type Action,type Desk,type Receipt} from "@/lib/demo/catalog";
import {parseNaira} from "@/lib/wallet/parseNaira";

const routes:Record<string,Action>={
  "/connect":"airtime","/wallet":"fund","/wallet/fund":"fund","/wallet/money":"send","/wallet/withdraw":"withdraw",
  "/wallet/recurring":"schedule","/wallet/naira-account":"fund","/wallet/dollar-account":"convert",
  "/transactions":"send","/cards":"issue","/cards/new":"issue","/marketplace":"esim","/esim":"esim",
  "/education":"tuition","/voice":"call","/agent":"sale","/buy/airtime":"airtime","/buy/data":"data",
  "/buy/electricity":"electricity","/buy/cable":"cable","/buy/betting":"betting","/buy/exam-pin":"exam",
  "/buy/gift-card":"gift","/buy/router-mifi":"router","/buy/intl-topup":"international","/buy/data-topup":"roaming",
  "/business":"invoice","/business/commerce":"invoice","/business/employees":"payroll","/business/vendors":"vendor",
  "/business/distributions":"payroll","/business/billing":"invoice"
};
const money=(n:number)=>"₦"+(n/100).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const field="block w-full min-w-0 rounded-xl border border-indigo/20 bg-white px-3 py-3 text-base text-indigo";
const primary="w-full rounded-xl bg-[#5041dc] px-4 py-3 font-semibold text-white disabled:opacity-50";
const hint:Partial<Record<Action,string>>={
  convert:"Example rate · ₦1,500 per $1. Dollar amounts round down to the nearest cent.",
  sale:"Your float covers the sale. You earn 2% in demo commission.",
  reset:"This restores the starting balance and clears open items. Previous examples stay in your history.",
  schedule:"You can run this example manually. It won’t charge you on a schedule.",
  invoice:"Create an example invoice, then record its payment here. No email will be sent.",
  refund:"Return the most recent paid invoice in full.",
  request:"Choose a sample payer. You can then try receiving the payment here.",
  install:"This updates the example plan. It won’t change your device."
};
export function Demo({path,initialAmount}:{path:string;initialAmount?:number}){
  const start=routes[path];
  if(!start)return null;
  const area=path.startsWith("/business")?"business":path==="/agent"?"agent":"personal";
  return <DemoDialog initialAmount={initialAmount} key={path} area={area} start={start} activity={path==="/transactions"}/>;
}
function DemoDialog({area,start,activity,initialAmount}:{initialAmount?:number;area:Area;start:Action;activity:boolean}){
  const modal=useRef<HTMLDialogElement>(null);
  const [data,set]=useState<Desk>();
  const [step,show]=useState<"entry"|"review"|"receipt"|"history">(activity?"history":"entry");
  const [action,choose]=useState<Action>(start);
  const [option,pick]=useState(0);
  const [amount,enter]=useState("");
  const [receipt,view]=useState<Receipt>();
  const [error,say]=useState("");
  const [busy,lock]=useState(false);
  const key=useRef("");
  const endpoint="/api/demo?area="+area;
  const state=data?.state;
  const fixed=state&&price(action,state);
  const value=fixed??parseNaira(amount);
  const choices:Action[]=[...groups[area],"reset"];
  function select(a:Action){
    choose(a);enter("");pick(0);say("");show("entry");
  }
  function preferred(d:Desk){
    if(ready(start,d.state,Date.now()))return start;
    if(start==="issue")return d.state.card==="frozen"?"unfreeze":"spend";
    if(start==="esim")return ready("install",d.state,Date.now())?"install":"renew";
    return start==="schedule"?"run":start==="invoice"?"paid":"fund";
  }
  async function sync(submit=false){
    if(busy)return;
    lock(true);say("");
    try{
      const res=await fetch(endpoint,submit?{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key.current},
        body:JSON.stringify({revision:data?.revision,action,amount:value,option})}:{cache:"no-store"});
      const d=await res.json();
      if(!res.ok){say(d.error||"Refresh and try again.");return;}
      set(d);
      if(submit){view(d.receipt);show("receipt");}
      else {
        select(preferred(d));
        if(initialAmount)enter((initialAmount/100).toFixed(2));
        if(activity)show("history");
      }
    }catch{say("Couldn’t load the demo. Refresh to check your activity.");}
    finally{lock(false);}
  }
  return <div className="mx-auto flex w-full max-w-lg justify-end px-4 py-1 text-sm">
    <button className="rounded-full bg-[#eeebff] px-4 py-2 font-semibold text-[#4131b9]" type="button" disabled={busy}
      onClick={()=>{set(undefined);modal.current?.showModal();void sync();}}>{activity?"Demo activity":initialAmount?"Try this amount in demo":"Try a demo"}</button>
    <dialog className="m-auto max-h-[90dvh] w-[min(92vw,420px)] overflow-y-auto rounded-3xl bg-white p-5 text-left text-sm text-indigo shadow-xl backdrop:bg-black/50" ref={modal} aria-label="Demo account">
      <div className="flex items-center justify-between"><strong className="capitalize">{area} demo</strong>
        <button type="button" className="p-2" onClick={()=>modal.current?.close()}>Close</button></div>
      <p className="mb-4">Uses sample accounts. No money moves or services are delivered.</p>
      {state&&data&&<>
        <div className="mb-4 rounded-2xl bg-[#211c52] p-4 text-white">
          <div className="flex items-center justify-between"><span>Demo {area==="agent"?"float":"balance"}</span>
            <button className="underline" disabled={busy} onClick={()=>{say("");show("history");}}>Activity</button></div>
          <div className="mt-1 break-words font-heading text-2xl font-bold">{money(state.balance)}</div>
          {state.usd>0&&<div>${(state.usd/100).toFixed(2)} USD</div>}
          {area==="agent"&&<div>Sales {money(state.sales)} · Commission {money(state.commission)}</div>}
          {state.card!=="none"&&<div>Card {state.card} · {money(state.spent)} of {money(state.limit)}</div>}
          {state.esim!=="none"&&<div>eSIM {state.expires<Date.now()?"expired":state.esim} · {new Date(state.expires).toLocaleDateString("en-GB")}</div>}
          {!!state.request&&<div>Requested from {state.payer} · {money(state.request)}</div>}
          {!!state.schedule&&<div>Scheduled top-up · {money(state.schedule)}</div>}
          {!!state.invoice&&<div>{state.customer} owes {money(state.invoice)}</div>}
        </div>
        {step==="entry"&&<div className="grid min-w-0 gap-3">
          <label className="min-w-0">What would you like to try?
            <select className={field} value={action} onChange={e=>select(e.target.value as Action)}>
              {choices.filter(a=>ready(a,state,Date.now())).map(a=><option key={a} value={a}>{actions[a]}</option>)}
            </select></label>
          {options[action]&&<label className="min-w-0">Example<select className={field} value={option} onChange={e=>pick(Number(e.target.value))}>
            {options[action]?.map((label,i)=><option key={label} value={i}>{label}</option>)}</select></label>}
          {hint[action]&&<p>{hint[action]}</p>}
          {fixed===undefined?<><label className="min-w-0">Demo amount (₦)<input className={field} value={amount} inputMode="decimal" placeholder="0.00" onChange={e=>enter(e.target.value)}/></label>
            <div className="flex flex-wrap gap-2">{[1000,5000,10000].map(n=><button className="rounded-lg bg-indigo/5 p-2" key={n} onClick={()=>enter(String(n))}>₦{n.toLocaleString("en-NG")}</button>)}</div></>:fixed>0?<strong>{money(fixed)}</strong>:null}
          <button className={primary} disabled={busy||value===null||value>100000000} onClick={()=>{key.current=crypto.randomUUID();show("review");}}>Review demo</button>
        </div>}
        {step==="review"&&<div className="grid gap-3">
          <h2 className="font-heading text-xl font-bold">{actions[action]}</h2>
          {options[action]&&<p>{options[action]?.[option]}</p>}
          {hint[action]&&<p>{hint[action]}</p>}
          {!!value&&<strong>{money(value)}</strong>}
          <button className={primary} disabled={busy} onClick={()=>sync(true)}>{busy?"Saving…":"Confirm demo"}</button>
          <button disabled={busy} onClick={()=>{say("");show("entry");}}>Edit details</button>
        </div>}
        {step==="receipt"&&receipt&&<div className="grid gap-3">
          <strong className="text-lg">Demo complete · {actions[receipt.action]}</strong>
          <div>{receipt.detail}</div>
          {!!receipt.amount&&<strong>{money(receipt.amount)}</strong>}
          <div>{receipt.ref} · {new Date(receipt.at).toLocaleString("en-GB")}</div>
          <div>Balance after this action · {money(receipt.balance)}</div>
          <button className={primary} onClick={()=>show("history")}>View demo activity</button>
          <button onClick={()=>select(preferred(data))}>Try another</button>
        </div>}
        {step==="history"&&<>
          <button className={primary} onClick={()=>select(preferred(data))}>Try another demo</button>
          <h2 className="mt-4 font-semibold">Recent demo activity</h2>
          {!data.history.length&&<p>Your demo activity will appear here.</p>}
          {data.history.map(item=><button key={item.ref} className="block w-full border-b py-3 text-left" onClick={()=>{view(item);show("receipt");}}>
            <strong>{actions[item.action]} {item.delta!==0&&(item.delta>0?"+":"−")+money(Math.abs(item.delta))}</strong>
            <div>{item.detail} · {item.ref}</div>
          </button>)}
        </>}
      </>}
      {busy&&!data&&<p role="status">Loading demo…</p>}
      {error&&<div role="alert" className="mt-3">{error} <button className="font-bold underline" onClick={()=>sync()}>Refresh</button></div>}
    </dialog>
  </div>;
}
