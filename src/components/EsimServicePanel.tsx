"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";

type View={stage:string;mb?:number;price?:number;beforeMb?:number;expiresAt?:string;receipt?:string};
const steps=["requested","cancelled","credited","refunded"];
export function EsimServicePanel({id,initial,refresh=0,onStage}:{id:string;initial?:View;refresh?:number;onStage?:(stage:string)=>void}) {
  const [view,setView]=useState(initial);
  const [message,setMessage]=useState("");
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [reload,setReload]=useState(0);
  const key=useRef("");
  const endpoint="/api/esim/"+id+"/service";
  const resource=JSON.stringify([endpoint,reload,refresh]);
  const [lastResource,rememberResource]=useState(resource);
  if(lastResource!==resource){
    rememberResource(resource);
    setConfirm(false);setView(undefined);
  }
  useEffect(()=>{
    const controller=new AbortController();

    fetch(endpoint,{cache:"no-store",signal:controller.signal}).then(async r=>{
      if(!r.ok) throw new Error();
      const data=await r.json();
      if(!controller.signal.aborted){setView(data);key.current=crypto.randomUUID();}
    }).catch(()=>{if(!controller.signal.aborted)setView({stage:"unavailable"});});
    return ()=>controller.abort();
  },[endpoint,reload,refresh]);
  useEffect(()=>{if(view) onStage?.(view.stage);},[view,onStage]);
  if(!view) return <p role="status">Checking plan options…</p>;
  const cancel=view.stage==="unused";
  const index=steps.indexOf(view.stage);
  const button="w-full rounded-xl bg-indigo p-3 text-sm font-semibold text-white disabled:opacity-50";
  return <section className="mb-5 space-y-4 rounded-3xl border border-indigo/10 bg-white p-5 text-sm text-indigo">
    <h2 className="font-heading text-lg font-bold">{index>=0?"Cancellation and refund":cancel?"Cancel unused eSIM":view.stage==="unavailable"?"Plan options":"Add data"}</h2>
    {index>=0 ? <>
      <ol className="space-y-3">{["Cancellation requested","Supplier cancelled the plan","Supplier credit confirmed","Refund paid to original wallet"].map((label,i)=>
        <li key={label} className={"flex items-center gap-3 "+(i>index?"text-indigo/60":"font-semibold")}><span className={"grid h-6 w-6 place-items-center rounded-full "+(i<=index?"bg-green-100 text-green-800":"bg-indigo/5")}>{i<=index?"✓":i+1}</span>{label}</li>)}</ol>
      {index<3 && <p>Wallet repayment requires independent finance approval. Keep your order receipt.</p>}
    </>:view.stage==="added"?<a className="block underline" href={"/wallet/receipt/"+view.receipt}>Data added · View receipt</a>:view.stage==="unavailable"?
      <p>No confirmed offer or cancellation is available. <Link className="underline" href="/support">Contact support</Link></p>:<>
      {cancel?<p>Request cancellation before revealing installation details. Installation will be paused. A refund requires supplier confirmation and finance review.</p>:<>
        <div className="flex justify-between rounded-2xl bg-indigo/5 p-4 font-semibold"><span>+{view.mb} MB</span><span>₦{((view.price||0)/100).toFixed(2)}</span></div>
        <p>Same eSIM and provider. Expiry stays {new Date(view.expiresAt!).toUTCString()}. Paid from your NGN wallet.</p>
      </>}
      {!confirm?<button className={button} onClick={()=>setConfirm(true)}>{cancel?"Review cancellation":"Review top-up"}</button>:
        <form className="space-y-3" onSubmit={async event=>{
          event.preventDefault();
          if(busy) return;
          const form=event.currentTarget;
          const pin=new FormData(form).get("pin");
          form.reset();setBusy(true);setMessage("");
          try {
            const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
              action:cancel?"cancel":"topup",pin,key:key.current,price:view.price,mb:view.mb,beforeMb:view.beforeMb,expiresAt:view.expiresAt})});
            const data=await r.json();
            if(r.ok){setView(data);setConfirm(false);}
            else setMessage(data.error||"Check this order again.");
          } catch {setMessage("Confirmation unavailable. Check your receipt before trying again.");}
          finally {setBusy(false);}
        }}>
          <label className="block font-semibold">Transaction PIN<input className="mt-2 block w-full rounded-xl border p-3" name="pin" type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]{4}" maxLength={4} required/></label>
          <button disabled={busy} className={button}>{busy?"Checking…":cancel?"Confirm cancellation":"Confirm and pay"}</button>
          <button disabled={busy} type="button" onClick={()=>setConfirm(false)}>Go back</button>
        </form>}
    </>}
    {message && <p role="alert">{message}</p>}
    <button className="underline" disabled={busy} onClick={()=>{setMessage("");setReload(n=>n+1);}}>Check latest status</button>
  </section>;
}
