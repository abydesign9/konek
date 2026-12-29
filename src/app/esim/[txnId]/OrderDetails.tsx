"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EsimServicePanel } from "@/components/EsimServicePanel";
import { DeliveryAccess } from "@/components/DeliveryAccess";
import type { EsimUsageView } from "@/lib/esim/esimService";

type Usage=Omit<EsimUsageView,"iccid">;
export function OrderDetails({id,place,status,initialUsage}:{id:string;place:string;status:string;initialUsage?:Usage}) {
  const [usage,setUsage]=useState(initialUsage);
  const [refresh,setRefresh]=useState(0);
  const [stage,setStage]=useState("");
  const cancelling=["requested","cancelled","credited","refunded"].includes(stage);
  const [busy,setBusy]=useState(status==="delivered");
  const [error,setError]=useState(false);
  const delivered=status==="delivered";
  const resource=JSON.stringify([id,delivered,refresh]);
  const [lastResource,rememberResource]=useState(resource);
  if(lastResource!==resource){
    rememberResource(resource);
    setBusy(delivered);setUsage(undefined);setError(false);
  }
  useEffect(()=>{
    if(!delivered) return;
    const controller=new AbortController();

    fetch("/api/esim/"+id+"/usage",{cache:"no-store",signal:controller.signal})
      .then(res=>{if(!res.ok) throw new Error();return res.json();})
      .then(data=>{if(!controller.signal.aborted){setUsage(data);setError(false);}})
      .catch(()=>{if(!controller.signal.aborted) setError(true);})
      .finally(()=>{if(!controller.signal.aborted) setBusy(false);});
    return ()=>controller.abort();
  },[id,delivered,refresh]);
  const closed=["failed","reversed","refunded","cancelled"].includes(status);
  const usable=usage && ["issued","active","installed"].includes(usage.status);
  const synced=usage?.syncedAt;
  return <>
    <section className="mb-5 rounded-3xl bg-indigo p-5 text-white">
      <p className="text-xs font-semibold uppercase tracking-widest text-white/75">{cancelling?(stage==="refunded"?"Refunded":"Cancellation in progress"):delivered?usage?.status||"Delivered":closed?status:"Processing"}</p>
      <h1 className="mt-2 font-heading text-2xl font-bold">{place} eSIM</h1>
      {delivered && usage && synced ? <>
        <p className="mt-5 text-xl font-bold">{usage.remainingMb===null?usage.usedMb+" MB used":usage.remainingMb+" MB left"}</p>
        {usage.totalMb!==null && usage.totalMb>0 && <>
          <progress aria-label="Data used" className="my-2 w-full accent-green-400" value={usage.usedMb} max={usage.totalMb}/>
          <p className="text-sm">{usage.usedMb} of {usage.totalMb} MB used</p>
        </>}
        <p className="mt-3 text-xs">Last confirmed {new Date(synced).toUTCString()}</p>
      </>:<p role="status" className="mt-4 text-sm">{delivered?(busy?"Checking usage…":"Usage has not been confirmed."):closed?"This order is closed. See your receipt for details.":"Keep this receipt. Check this order again before buying another plan."}</p>}
      {usage?.expiresAt && <p className="mt-2 text-xs">Expiry · {new Date(usage.expiresAt).toUTCString()}</p>}
      {error && <p role="alert" className="mt-2 text-sm">Update unavailable. Check your connection or contact support.</p>}
      {delivered?<button disabled={busy} className="mt-4 rounded-xl border border-white/40 px-4 py-2 text-sm" onClick={()=>setRefresh(n=>n+1)}>{busy?"Updating…":"Refresh usage"}</button>:!closed && <a className="mt-4 block underline" href={"/esim/"+id}>Check delivery</a>}
    </section>
    {(delivered || status==="refunded") && <EsimServicePanel id={id} refresh={refresh} onStage={setStage}/>}
    {stage==="added" && <p className="mb-4 text-sm">Refresh usage to see your updated allowance.</p>}
    {delivered && !cancelling && usable && !error && !busy ? <>
      <p className="mb-4 text-sm">Connect to Wi-Fi. In mobile settings, choose Add eSIM and scan the QR from another screen or enter the details manually. Keep your installed profile until support confirms it can be reinstalled.</p>
      <DeliveryAccess key={id} id={id} kind="esim"/>
    </>:<Link className="mb-4 block underline" href="/support">Get help with this order</Link>}
    <a className="mb-4 block text-sm underline" href={"/wallet/receipt/"+id}>Order receipt · {id.slice(0,8)}</a>
  </>;
}
