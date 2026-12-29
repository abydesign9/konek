"use client";
import {usePathname} from "next/navigation";
import {useRef,useState} from "react";
import {actions,groups,options,price,ready,type Area,type Action,type Desk,type Receipt} from "@/lib/demo/catalog";

const money=(n:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN"}).format(n/100);
const routes:Record<string,Action>={
  home:"fund",wallet:"fund",fund:"fund",money:"send",withdraw:"withdraw","dollar-account":"convert",
  "global-account":"virtual","naira-account":"virtual",recurring:"schedule",cards:"issue",esim:"esim",
  education:"tuition",voice:"call",marketplace:"market",squads:"squad",airtime:"airtime",data:"data",
  electricity:"electricity",cable:"cable",betting:"betting","exam-pin":"exam","gift-card":"gift",
  "intl-topup":"international","data-topup":"roaming","router-mifi":"router",agent:"sale",
  business:"businessFund",books:"invoice",vendors:"vendor",employees:"payroll",billing:"subscription",
  registration:"registration",distributions:"distribution",campaigns:"campaign",commerce:"commerce"
};
const field="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-900";
const primary="rounded-xl bg-indigo px-4 py-3 font-bold text-white disabled:opacity-50";
export default function ProductPayments(){
  const path=usePathname();
  if(process.env.NEXT_PUBLIC_TEST_CHECKOUT!=="true" || !/^\/(home|wallet|buy|cards|education|esim|voice|marketplace|squads|agent|business|transactions|rewards|connect)(\/|$)/.test(path))return null;
  const area=path.startsWith("/business")?"business":path.startsWith("/agent")?"agent":"personal";
  const product=area==="business"&&path.includes("/cards")?"businessCard":routes[path.split("/").pop()??""];
  return <Checkout key={path} area={area} initial={(groups[area] as Action[]).includes(product)?product:groups[area][0]}/>;
}
function Checkout({area,initial}:{area:Area;initial:Action}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [checkedAt,setCheckedAt]=useState(0);
  const [desk,setDesk]=useState<Desk>();
  const [selected,select]=useState<Action>(initial);
  const [amount,setAmount]=useState("1000");
  const [option,setOption]=useState(0);
  const [method,setMethod]=useState("wallet");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [receipt,show]=useState<Receipt>();
  const url=area==="business"?"/api/business/payment-tests?area=business":"/api/demo?area="+area;
  const state=desk?.state,pending=state?.pending;
  const action=pending?.action??selected;
  const fixed=pending?.amount??(state?price(action,state):undefined);
  const value=fixed??(/^\d{1,7}(\.\d{1,2})?$/.test(amount)?Math.round(Number(amount)*100):0);
  const allowed=state&&ready(action,state,checkedAt);
  async function request(scenario?:string){
    if(busy)return;
    setBusy(true);setNotice("");show(undefined);
    try{
      const res=await fetch(url,scenario?{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":crypto.randomUUID()},
        body:JSON.stringify({action,amount:value,option:pending?.option??option,revision:desk?.revision,
          method:pending?"transfer":value===0?"wallet":method,scenario})}:{cache:"no-store"});
      const data=await res.json();
      if(!res.ok)throw Error(data.error||"Refresh and try again.");
      setCheckedAt(Date.now());setDesk(data);show(data.receipt);
    }catch(e){
      setDesk(undefined);setNotice(e instanceof Error?e.message:"Refresh to check your last test payment.");
    }finally{setBusy(false);}
  }
  return <>
    <button type="button" className="fixed right-3 top-[32%] z-40 rounded-full border border-indigo/20 bg-white px-3 py-2 text-xs font-bold text-indigo shadow-md print:hidden"
      onClick={()=>{dialog.current?.showModal();void request();}}>Test payments</button>
    <dialog ref={dialog} className="m-auto max-h-[90dvh] w-[min(94vw,440px)] overflow-auto rounded-3xl bg-white p-5 text-slate-900 shadow-xl backdrop:bg-black/40" aria-label="Test payments">
      <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Test payments</h2>
        <button type="button" className="rounded-lg px-3 py-2 font-bold" onClick={()=>dialog.current?.close()}>Close</button></div>
      <p className="my-3 text-sm">Only your test balance changes. No real payment, approval, filing or delivery takes place.</p>
      {busy&&<p role="status">Checking test activity…</p>}
      {notice&&<p role="alert">{notice} <button className="underline" onClick={()=>void request()}>Refresh</button></p>}
      {state&&desk&&<div className="grid gap-3">
        <div className="rounded-2xl bg-indigo p-4 text-white"><p className="text-sm capitalize">{area} test balance</p>
          <strong className="text-2xl">{money(state.balance)}</strong>
          {area==="personal"&&<p className="text-xs">USD {(state.usd/100).toFixed(2)} · Card {state.card} · eSIM {state.esim}</p>}
          {area==="agent"&&<p>Commission {money(state.commission)}</p>}
        </div>
        {receipt&&<p role="status" className="rounded-xl bg-slate-100 p-3">Test {receipt.method} · {receipt.status} · {money(receipt.amount)}<br/>{receipt.ref}</p>}
        <label>Product or action<select className={field} disabled={!!pending||busy} value={action} onChange={e=>{select(e.target.value as Action);setOption(0);show(undefined);}}>
          {[...groups[area],"reset" as const].map(a=><option key={a} value={a}>{actions[a]}</option>)}</select></label>
        {options[action]&&<label>Example<select className={field} disabled={!!pending||busy} value={pending?.option??option} onChange={e=>setOption(Number(e.target.value))}>
          {options[action]?.map((x,i)=><option key={x} value={i}>{x}</option>)}</select></label>}
        {fixed!==0&&<label>Amount (₦)<input className={field} inputMode="decimal" disabled={fixed!==undefined||busy} value={fixed===undefined?amount:fixed/100} onChange={e=>setAmount(e.target.value)}/></label>}
        {pending?<><p>Bank transfer pending · {money(value)}</p><button disabled={busy} className={primary} onClick={()=>void request("receive")}>Confirm receipt</button>
          <button disabled={busy} onClick={()=>void request("reject")}>Reject transfer</button></>:<>
          {fixed!==0&&<label>Test method<select className={field} disabled={busy} value={method} onChange={e=>setMethod(e.target.value)}>
            <option value="wallet">Wallet</option><option value="card">Card</option><option value="transfer">Bank transfer</option></select></label>}
          {!allowed&&<p>Complete the earlier step first or choose another action.</p>}
          <button className={primary} disabled={!allowed||busy||(fixed!==0&&(!value||value>100000000))} onClick={()=>void request(fixed!==0&&method==="transfer"?"pending":"approve")}>
            {fixed===0?actions[action]:"Simulate "+money(value)}</button>
          {method==="card"&&fixed!==0&&<button disabled={busy||!allowed||!value||value>100000000} onClick={()=>void request("decline")}>Simulate card decline</button>}
        </>}
        <h3 className="font-bold">Recent test activity</h3>
        {!desk.history.length&&<p>No payments yet.</p>}
        {desk.history.slice(0,8).map(r=><div className="border-t pt-2 text-sm" key={r.ref}><strong>{actions[r.action]} · {money(r.amount)}</strong>
          <p>{r.method} {r.status} · {r.ref}</p></div>)}
      </div>}
    </dialog>
  </>;
}
