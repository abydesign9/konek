"use client";
import {useEffect,useState} from "react";
import {OrderCard,CaseCard,type Case,type Order} from "./RecoveryCards";

function useQueue<T>(path:string){
  const [items,setItems]=useState<T[]>([]);
  const [version,setVersion]=useState(0);
  const [state,setState]=useState("loading");
  const refresh=()=>setVersion(v=>v+1);
  useEffect(()=>{
    const controller=new AbortController();
    setState("loading");
    const load=async()=>{
      try {
        const res=await fetch(path,{cache:"no-store",signal:controller.signal});
        if(!res.ok) throw new Error();
        const data=await res.json();
        if(!controller.signal.aborted){setItems(data.items);setState("ready");}
      }catch{if(!controller.signal.aborted){setItems([]);setState("error");}}
    };
    void load();
    function visibility(){if(document.hidden){controller.abort();setItems([]);setState("loading");}else refresh();}
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pageshow",refresh);
    return ()=>{controller.abort();document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pageshow",refresh);};
  },[path,version]);
  return {state,items,refresh};
}
function Controls({state,refresh}:{state:string;refresh:()=>void}){
  return <div className="my-3 flex flex-wrap items-center justify-between gap-2 text-sm text-indigo">
    <span role="status">{state==="loading"?"Checking orders…":state==="error"?"Unable to load orders. Check your sign-in and access.":"Latest order status"}</span>
    <button className="min-h-12 rounded-xl border border-indigo/20 px-4 font-semibold" onClick={refresh}>Refresh</button>
  </div>;
}
export function PaymentRecovery(){
  const list=useQueue<Order>("/api/purchases/recovery");
  return <>
    <p className="text-sm text-indigo/70">Orders from your personal account appear here across devices. Open payments come first.</p>
    <Controls {...list}/>
    {list.state==="ready" && !list.items.length && <p>No recent orders. If a payment is missing, contact support before paying again.</p>}
    <div className="space-y-4">{list.items.map(item=><OrderCard key={item.id} item={item}/>)}</div>
    <a className="block py-4 font-semibold underline" href="/support">Get help with a payment</a>
  </>;
}
export function SupplierQueue(){
  const path="/api/admin/supplier-cases";
  const list=useQueue<Case>(path);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function claim(item:Case) {
    setBusy(true);setMessage("");
    try{
      const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id,reason:item.reason})});
      setMessage(res.ok?"Case assigned.":"The case may already be assigned or resolved.");
    }catch{setMessage("Assignment unconfirmed. Refresh before trying again.");}
    finally{setBusy(false);list.refresh();}
  }
  return <section className="my-6">
    <h2 className="font-heading text-lg font-semibold">Supplier cases</h2>
    <Controls {...list}/><p role="status">{message}</p>
    {list.state==="ready" && !list.items.length && <p>No open supplier cases.</p>}
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{list.items.map(item=><div key={item.id} className="min-w-0">
      <CaseCard item={item} busy={busy} claim={()=>claim(item)}/>
      <p className="break-all px-3 py-2 text-xs">{item.id}</p>
    </div>)}</div>
  </section>;
}
