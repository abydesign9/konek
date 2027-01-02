"use client";
import {useEffect,useState} from "react";
import {currencies,displayRates} from "@/lib/money/displayRates";

export function TransferRates(){
  const [draft,setDraft]=useState<Record<string,string>|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,say]=useState("Loading rates…");
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/public/transfer-rates",{cache:"no-store",signal:controller.signal})
      .then(async response=>{
        if(!response.ok)throw new Error();
        const rates=displayRates((await response.json()).rates);
        const values:Record<string,string>={};
        for(const c of currencies){
          values[c]=rates?String(rates[c][0]):"";
          values[c+"Fee"]=rates?(rates[c][1]/100).toFixed(2):"";
        }
        setDraft(values);
        say(rates?"":"Enter all three rates and fees to activate the homepage calculator.");
      }).catch(()=>{if(!controller.signal.aborted)say("Could not load rates. Reload the page to retry.")});
    return ()=>controller.abort();
  },[]);
  if(!draft)return <p role="status">{message}</p>;
  return <form onSubmit={async e=>{
    e.preventDefault();
    if(busy)return;
    const body=Object.fromEntries(currencies.map(c=>[c,[Number(draft[c]),Math.round(Number(draft[c+"Fee"])*100)]]));
    if(!displayRates(body)){say("Check rates and fees.");return}
    setBusy(true);
    say("Saving…");
    try{
      const r=await fetch("/api/admin/rates/transfers",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      say(r.ok?"Homepage rates published.":(await r.json()).error||"Could not save.");
    }catch{say("Unable to confirm the update. Reload before retrying.")}
    finally{setBusy(false)}
  }}>
    <p className="text-sm">Homepage calculator only. Rates are naira per unit. Fees are in the sending currency. This does not change product FX or settlement rates.</p>
    <fieldset disabled={busy} className="space-y-3 my-4">
    {currencies.map(c=><div key={c} className="grid grid-cols-2 gap-3">{[c,c+"Fee"].map(k=>
      <label key={k} className="text-sm">{k===c?"NGN per "+c:c+" fee"}
        <input className="block w-full border rounded-xl bg-white px-3 py-2 text-base text-indigo" required type="number" min={k===c?"0.01":"0"} max={k===c?100000:1000} step="0.01" value={draft[k]} onChange={e=>{setDraft({...draft,[k]:e.target.value});say("")}} />
      </label>)}</div>)}
    <button className="rounded-xl px-4 py-3 bg-indigo text-white font-semibold" type="submit">Publish homepage rates</button>
    </fieldset>
    <p role="status" className="text-sm">{message}</p>
  </form>
}
