"use client";
import {useEffect,useState,useRef} from "react";
import {Reminder} from "@/components/Assurance";
import {Invoice,type Bill} from "@/components/CommerceViews";
export default function Guest(){
 const [bill,set]=useState<Bill&{closed:boolean;notice:string}>(),[msg,say]=useState("Checking the private link…"),[busy,lock]=useState(false);
 const key=useRef("");
 useEffect(()=>{
  const load=()=>{set(undefined);key.current="";
   const token=location.hash.slice(1);
   fetch("/api/pay-invoice",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"view",token})})
    .then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(token===location.hash.slice(1)){set(d);say(d.closed?"This invoice is closed for payments.":"");}})
    .catch(()=>say("Link unavailable. Request a current invoice from the business."));};
  load();window.addEventListener("hashchange",load);return ()=>window.removeEventListener("hashchange",load);
 },[]);
 const reminders=async(enabled:boolean)=>{
  const response=await fetch("/api/pay-invoice",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"reminders",enabled,token:location.hash.slice(1)})}).catch(()=>null);
  say(response?.ok?(enabled?"Daily in-app reminders enabled.":"Reminders stopped."):"Sign in and check the original invoice link.");
 };
 return <main className="mx-auto grid max-w-md gap-4 p-5 text-indigo"><h1 className="font-heading text-2xl font-bold">Konek · Review invoice</h1>
 {bill&&<Invoice bill={bill}/>}<p role="status" className="break-all">{msg}</p>
 {bill&&<p>{bill.notice}</p>}
 {bill&&!bill.closed&&<div className="grid gap-2"><Reminder onClick={()=>reminders(true)}/><button className="min-h-12 rounded-xl bg-emerald-50" onClick={()=>reminders(false)}>Stop reminders</button></div>}
 {bill&&!bill.closed&&<form className="grid gap-4" onSubmit={async e=>{
  e.preventDefault();if(busy)return;lock(true);
  const amount=Math.round(Number(new FormData(e.currentTarget).get("amount"))*100);
  key.current||=crypto.randomUUID();
  try{
   const r=await fetch("/api/pay-invoice",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key.current},body:JSON.stringify({action:"pay",token:location.hash.slice(1),amount,version:bill.version,currency:"USD",method:"lab"})});
   if(!r.ok)throw Error();const d=await r.json();set({...d,closed:true});say(d.outcome==="settled"?"Test payment confirmed · Receipt "+d.receipt:"Amount under review. No credit posted.");
  }catch{say("Confirmation unavailable. Check the original invoice before retrying.");}finally{lock(false);}
 }}>
 <label>Amount in USD<input className="mt-2 w-full rounded-xl border p-3" required type="number" name="amount" step=".01" min=".01" max={(+bill.total-+bill.paid)/100} defaultValue={(+bill.total-+bill.paid)/100}/></label>
 <button className="rounded-xl bg-indigo p-4 text-white" disabled={busy}>Confirm simulated payment</button></form>}
 </main>;
}
