"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
export function AirtimeStatus({id}:{id:string}){
 const router=useRouter();
 const [busy,lock]=useState(false),[message,set]=useState("Your money is on hold. Check delivery before trying again.");
 return <section className="mb-5 rounded-2xl bg-white p-4">
   <p role="status">{message}</p>
   <button disabled={busy} className="mt-3 rounded-xl bg-indigo px-4 py-3 text-white" onClick={async()=>{
     lock(true);
     try{
       const res=await fetch("/api/purchases/airtime/"+id,{method:"POST"});
       const result=await res.json();
       set(result.error||(result.status==="pending"?"Still processing. Please do not buy again.":"Refreshing your receipt…"));
       router.refresh();
     }catch{set("Unable to check now. Please do not buy again.");}
     finally{lock(false);}
   }}>{busy?"Checking…":"Check VTpass delivery"}</button>
 </section>;
}
