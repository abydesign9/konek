"use client";
import {useState} from "react";
export function RegistrationCheck({id}:{id:string}){
  const [result,set]=useState<{reg_number:string;legal_name:string;brand_name:string|null}>();
  const [message,warn]=useState("");
  const [busy,lock]=useState(false);
  return <details className="mt-2 text-sm" onToggle={e=>{if(!e.currentTarget.open){set(undefined);warn("");}}}>
    <summary className="cursor-pointer font-semibold text-indigo">Check CAC details</summary>
    {result?<div className="mt-3 break-words rounded-xl bg-ivory p-3">
      <strong>{result.legal_name} · {result.reg_number}</strong>
      {result.brand_name&&<p>Trading as {result.brand_name}</p>}
      <p>Compare the registered name and number. Authority to act for the business requires separate evidence.</p>
      <a href="https://icrp.cac.gov.ng/public-search" target="_blank" rel="noopener noreferrer" className="underline">Search official CAC records ↗</a>
    </div>:<form className="mt-2 flex flex-wrap gap-2" onSubmit={async e=>{
      e.preventDefault();
      const form=e.currentTarget;
      const reason=new FormData(form).get("reason");
      lock(true);warn("");
      try{
        const response=await fetch("/api/admin/business/"+id+"/cac",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason})});
        const data=await response.json();
        if(!form.closest("details")?.open)return;
        if(response.ok)set(data);else warn(data.error||"Couldn’t open the record.");
      }catch{warn("Couldn’t open the record.");}finally{lock(false);}
    }}>
      <input className="min-w-0 rounded-xl border p-2" name="reason" required minLength={5} maxLength={160} aria-label="Review reason" placeholder="Review reason"/>
      <button disabled={busy} className="font-semibold">View registration</button>
      {message&&<p role="alert">{message}</p>}
    </form>}
  </details>;
}
