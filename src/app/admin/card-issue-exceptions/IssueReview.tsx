"use client";
import {useState,type FormEvent} from "react";
import {money} from "@/lib/books/math";

export type RequestRow={id:string;legal_name:string;full_name:string;currency:string;monthly:string;request_reason:string;cost_centre_name?:string|null};

export function IssueReview({initial}:{initial:RequestRow[]}){
 const [search,filter]=useState("");
 const [requests,setRequests]=useState(initial),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 async function review(event:FormEvent<HTMLFormElement>,id:string){
   event.preventDefault();
   const form=event.currentTarget,reason=new FormData(form).get("reason");
   const approve=(event.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="approve";
   setBusy(true);setNotice("");
   try{
     const res=await fetch("/api/admin/card-issue-exceptions",{method:"POST",headers:{"Content-Type":"application/json"},
       body:JSON.stringify({id,approve,reason})});
     const result=await res.json();
     if(!res.ok){setNotice(result.error||"Could not record the review.");return;}
     setRequests(rows=>rows.filter(row=>row.id!==id));
     setNotice(approve?"Test issuance approved.":"Request declined.");
   }catch{setNotice("Review status unavailable. Refresh the queue before retrying.");}
   finally{setBusy(false);}
 }
 return <section className="my-4 grid gap-3">
   <p>Review requests for a second card for the same holder. Decisions use the test issuer.</p>
   <p role="status">{notice}</p>
   {!requests.length&&<p>No requests awaiting review.</p>}
   <label>Search {requests.length} pending requests<input className="block rounded-xl border p-3" type="search" value={search} onChange={e=>filter(e.target.value)} placeholder="Company, holder or cost centre"/></label>
   {requests.filter(r=>[r.full_name,r.legal_name,r.cost_centre_name].some(v=>v?.toLowerCase().includes(search.trim().toLowerCase()))).map(row=><form className="rounded-xl bg-white p-4" key={row.id} onSubmit={event=>review(event,row.id)}>
     <h2 className="font-semibold">{row.legal_name} · {row.full_name}</h2>
     {row.cost_centre_name&&<p>Cost centre · {row.cost_centre_name}</p>}
     <p>Monthly limit · {money(Number(row.monthly),row.currency)}</p>
     <p className="break-words">{row.request_reason}</p>
     <label className="my-2 block">Review reason<textarea className="block w-full rounded-lg border p-2" name="reason" required minLength={8} maxLength={300}/></label>
     <div className="flex flex-wrap gap-3">
       <button disabled={busy} type="submit" value="reject" className="rounded-lg border px-3 py-2">Decline</button>
       <button disabled={busy} type="submit" value="approve" className="rounded-lg bg-indigo px-3 py-2 text-white">Approve test issuance</button>
     </div>
   </form>)}
 </section>;
}
