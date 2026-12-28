import {useState} from "react";

export function BookAccess({id}:{id:string}){
 const [summary,show]=useState<Record<string,number>>();
 const [plan,set]=useState(""),[error,warn]=useState(""),[busy,lock]=useState(false);
 async function request(reason?:string){
  lock(true);warn("");
  try{
   const response=await fetch("/api/admin/business/"+id+"/books",reason?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason,plan:plan==="standard"?"read_only":"standard"})}:{cache:"no-store"});
   const data=await response.json();
   if(response.ok){set(data.plan);if(data.summary)show(data.summary);}else{set("");warn(data.error);}
  }catch{set("");warn("Check the access status again.");}finally{lock(false);}
 }
 return <div className="rv-book-access mt-2 text-xs">
 <button disabled={busy} onClick={()=>void request()} className="underline">Check business books access</button>
 {plan&&summary&&<section className="rv-surface my-3" aria-label="Business operations">
 <div className="rv-head"><h3>Business operations</h3><span>{plan==="standard"?"Entries enabled":"Read only"}</span></div>
 <div className="rv-metrics">{Object.entries({members:"Active team members",units:"Business units",invoices:"Issued invoices",disputes:"Disputed records"}).map(([k,v])=>
 <div key={k}>{v}<strong>{summary[k]}</strong></div>)}</div>
 <h3>Reconciliation</h3>
 {Object.entries({pending:"Pending test plans",failed:"Failed test plans",test_rows:"Unresolved bulk test rows",investigations:"Open investigations"}).map(([k,v])=>
 <div className="flex justify-between border-b py-3" key={k}><span>{v}</span><strong>{summary[k]}</strong></div>)}
 <p className="mt-3">Counts for this business only. This view cannot change balances or settle payments.</p>
 </section>}
 {plan&&<form key={plan} onSubmit={e=>{e.preventDefault();void request(String(new FormData(e.currentTarget).get("reason")));}}>
 <p>{plan==="standard"?"Entries enabled":"Read only"} · Restoring access requires a second administrator.</p>
 <input required minLength={8} maxLength={180} name="reason" aria-label="Access change reason" placeholder="Reason for change" className="border p-2"/>
 <button className="rounded-xl bg-indigo p-2 text-white" disabled={busy}>{plan==="standard"?"Pause entries":"Restore entries"}</button>
 </form>}
 {error&&<p role="alert">{error}</p>}</div>;
}
