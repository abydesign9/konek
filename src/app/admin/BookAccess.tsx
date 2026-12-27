import {useState} from "react";

export function BookAccess({id}:{id:string}){
 const [plan,set]=useState(""),[error,warn]=useState(""),[busy,lock]=useState(false);
 async function request(reason?:string){
  lock(true);warn("");
  try{
   const response=await fetch("/api/admin/business/"+id+"/books",reason?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason,plan:plan==="standard"?"read_only":"standard"})}:{cache:"no-store"});
   const data=await response.json();
   if(response.ok)set(data.plan);else{set("");warn(data.error);}
  }catch{set("");warn("Check the access status again.");}finally{lock(false);}
 }
 return <div className="mt-2 text-xs">
 <button disabled={busy} onClick={()=>void request()} className="underline">Check business books access</button>
 {plan&&<form key={plan} onSubmit={e=>{e.preventDefault();void request(String(new FormData(e.currentTarget).get("reason")));}}>
 <p>{plan==="standard"?"Entries enabled":"Read only"} · Restoring access requires a second administrator.</p>
 <input required minLength={8} maxLength={180} name="reason" aria-label="Access change reason" placeholder="Reason for change" className="border p-2"/>
 <button className="rounded-xl bg-indigo p-2 text-white" disabled={busy}>{plan==="standard"?"Pause entries":"Restore entries"}</button>
 </form>}
 {error&&<p role="alert">{error}</p>}</div>;
}
