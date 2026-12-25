"use client";
import {useEffect,useRef,useState} from "react";
import type {Check} from "./RecoveryCards";

export function BillLookup({input,confirmed}:{input:object;confirmed:(result:Check)=>void}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function verify(){
    const controller=new AbortController();
    active.current=controller;
    setError("");setBusy(true);
    try{
      const r=await fetch("/api/verify/meter",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(input),cache:"no-store",signal:controller.signal});
      const data=await r.json();
      if(controller.signal.aborted)return;
      if(!r.ok||!data.verified) setError(data.error||"Unable to confirm this account.");
      else confirmed(data);
    }catch{if(!controller.signal.aborted)setError("Check your connection and try verification again.");}
    finally{if(!controller.signal.aborted)setBusy(false);}
  }
  return <div className="mt-6 space-y-3 text-sm text-indigo">
    <p>Test biller lookup. Review your account and total before paying.</p>
    <button type="button" disabled={busy} className="min-h-12 w-full rounded-xl bg-indigo px-4 py-3 font-semibold text-white" onClick={verify}>{busy?"Checking…":"Verify and review"}</button>
    {error&&<p role="alert" className="text-red-800">{error}</p>}
  </div>;
}
