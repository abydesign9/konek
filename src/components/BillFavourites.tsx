"use client";

import { useEffect,useState } from "react";
type Item={id:string;network:string;subscriber:string;meter:"prepaid"|"postpaid"|null};
const endpoint="/api/purchases/favourites";
async function change(action:"save"|"remove",id:string) {
  const reply=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,id,consent:action==="save"}),cache:"no-store"});
  if(!reply.ok) throw new Error();
  return reply.json();
}
export function SaveFavourite({id}:{id:string}) {
  const [saved,setSaved]=useState("");
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  return <section className="mb-5 space-y-3 rounded-3xl border border-indigo/10 bg-white p-5 text-indigo">
    <h2 className="font-heading font-bold">{saved?"Favourite saved":"Pay this recipient again"}</h2>
    <p className="text-sm">Save the provider and recipient from this receipt. You’ll choose a new amount or plan and confirm each payment.</p>
    <button className="rounded-xl border border-indigo/20 px-4 py-2 text-sm font-semibold" disabled={busy} onClick={async()=>{
      setBusy(true);setError(false);
      try{const data=await change(saved?"remove":"save",saved||id);setSaved(saved?"":data.id);}
      catch{setError(true);}finally{setBusy(false);}
    }}>{busy?"Updating…":saved?"Remove favourite":"Save as favourite"}</button>
    {error && <p role="alert">Couldn’t update this favourite. Check your saved recipients.</p>}
  </section>;
}

export function Favourites({kind,choose,initial=[]}:{kind:string;choose:(item:Item)=>void;initial?:Item[]}) {
  return <RecipientList key={kind} kind={kind} choose={choose} initial={initial}/>;
}
function RecipientList({kind,choose,initial}:{kind:string;choose:(item:Item)=>void;initial:Item[]}){
  const [items,setItems]=useState(initial);
  const [message,setMessage]=useState("Checking favourites…");
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(endpoint+"?kind="+kind,{signal:controller.signal,cache:"no-store"}).then(async r=>{
      const data=await r.json();
      if(r.status===503 && data.code==="programme_unavailable"){
        if(!controller.signal.aborted){setItems([]);setMessage("Saved recipients · Coming soon");}
        return;
      }
      if(!r.ok) throw new Error();
      if(!controller.signal.aborted){setItems(data.items);setMessage("");}
    }).catch(()=>{if(!controller.signal.aborted)setMessage("Favourites unavailable.");});
    return ()=>controller.abort();
  },[kind,retry]);
  return <section className="mx-auto mb-4 max-w-lg px-5 text-indigo">
    <h2 className="mb-2 font-heading font-bold">Favourites</h2>
    <p role="status" className="text-sm text-indigo/70">{message||(!items.length?"Save a recipient from a completed receipt.":"Choose a recipient, then review the new payment.")}</p>
    {message.includes("unavailable") && <button className="underline" onClick={()=>{setMessage("Checking favourites…");setRetry(n=>n+1);}}>Try again</button>}
    {items.map(item=><div key={item.id} className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-indigo/10 bg-white p-4">
      <button type="button" className="text-left" onClick={()=>{choose(item);setMessage("Recipient filled. Check the details before confirming.");}}>
        <strong>{item.network} {item.meter}</strong><span className="block text-sm">•••• {item.subscriber.slice(-4)}</span>
      </button>
      <button type="button" className="text-xs underline" onClick={async()=>{
        try{await change("remove",item.id);setItems(old=>old.filter(x=>x.id!==item.id));setMessage("Favourite removed.");}
        catch{setMessage("Update unavailable.");}
      }}>Remove</button>
    </div>)}
  </section>;
}
