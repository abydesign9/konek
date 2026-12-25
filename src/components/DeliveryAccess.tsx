"use client";
import {useEffect,useRef,useState} from "react";
import {QrCode} from "./QrCode";

type Delivery={qrPayload?:string;matchingId?:string;smdpAddress?:string;token?:string};
export function DeliveryAccess({id,kind}:{id:string;kind:"esim"|"electricity"}) {
  const esim=kind==="esim";
  const [data,setData]=useState<Delivery|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const inflight=useRef<AbortController|null>(null);
  const pin=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    function clear() {
      inflight.current?.abort();
      if(pin.current) pin.current.value="";
      setData(null);setBusy(false);
    }
    document.addEventListener("visibilitychange",clear);
    window.addEventListener("pagehide",clear);
    return ()=>{inflight.current?.abort();document.removeEventListener("visibilitychange",clear);window.removeEventListener("pagehide",clear);};
  },[id]);
  useEffect(()=>{
    if(!data) return;
    const timeout=setTimeout(()=>setData(null),60000);
    return ()=>clearTimeout(timeout);
  },[data]);
  return <section className="mb-5 space-y-4 rounded-3xl border border-indigo/10 bg-white p-5 text-indigo">
    <h2 className="font-heading text-lg font-bold">{esim?"Install your eSIM":"Retrieve electricity token"}</h2>
    {data ? <>
      <p role="status" className="text-sm">These details hide after one minute. Keep them private.</p>
      {esim && data.qrPayload ? <div className="space-y-3 text-center">
        <QrCode value={data.qrPayload} size={196}/>
        <p className="break-all text-left text-sm">SM-DP+ address<br/><strong>{data.smdpAddress}</strong></p>
        <p className="break-all text-left text-sm">Activation code<br/><strong>{data.matchingId}</strong></p>
      </div> : <p className="break-all rounded-xl bg-indigo/5 p-4 font-mono text-lg">{data.token}</p>}
      <button className="w-full rounded-xl border py-3" onClick={()=>setData(null)}>Hide details</button>
    </> : <form className="space-y-4" onSubmit={async e=>{
      e.preventDefault();
      if(busy || !pin.current) return;
      const controller=new AbortController();
      inflight.current=controller;
      const body=JSON.stringify({pin:pin.current.value});
      pin.current.value="";
      setBusy(true);setError("");
      try {
        const response=await fetch(esim?"/api/esim/"+id+"/activation":"/api/purchases/"+id+"/token",
          {method:"POST",headers:{"Content-Type":"application/json"},body,cache:"no-store",signal:controller.signal});
        const result=await response.json();
        if(controller.signal.aborted) return;
        if(!response.ok) setError(result.error || "Details unavailable.");
        else setData(result);
      } catch {if(!controller.signal.aborted) setError("Check your connection and try this receipt again.");}
      finally {if(!controller.signal.aborted) setBusy(false);}
    }}>
      <p className="text-sm leading-relaxed text-indigo/75">{esim?"Your QR code and manual setup details are private.":"Use the original payment receipt to view your token."} This won’t place another order.</p>
      <label className="block text-sm font-semibold">Transaction PIN
        <input ref={pin} required type="password" autoComplete="off" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="4 digits" className="mt-2 block w-full rounded-xl border border-indigo/20 p-3 text-base"/>
      </label>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-indigo p-3 font-semibold text-white">{busy?"Checking…":esim?"Show installation details":"Show my token"}</button>
    </form>}
    <a className="block text-center text-sm underline" href="/support">Get help with this order</a>
  </section>;
}
