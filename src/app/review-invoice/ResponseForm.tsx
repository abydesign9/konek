"use client";
import {useEffect,useState} from "react";
import type {reviewInvoice} from "@/lib/books/collection";
import {money} from "@/lib/books/math";
type Invoice=Awaited<ReturnType<typeof reviewInvoice>>;
async function post(action:string):Promise<Invoice>{
 const token=location.hash.slice(1);
 if(!/^[a-f0-9]{64}$/.test(token))throw Error();
 const res=await fetch("/api/review-invoice",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,action})});
 if(!res.ok||location.hash.slice(1)!==token)throw Error();
 return res.json();
}
export default function ResponseForm(){
 const [q,set]=useState<Invoice>(),[busy,lock]=useState(false),[failed,fail]=useState(false);
 useEffect(()=>{
   let active=true;
   const reload=()=>location.reload();
   window.addEventListener("hashchange",reload);
   post("view").then(d=>{if(active)set(d);}).catch(()=>{if(active)fail(true);});
   return ()=>{active=false;window.removeEventListener("hashchange",reload);};
 },[]);
 async function update(action:string){
   lock(true);
   try{set(await post(action));}catch{fail(true);set(undefined);}finally{lock(false);}
 }
 if(!q)return <main className="mx-auto max-w-xl p-8" role="status">{failed?"This invoice link is unavailable. Ask the business for a current link.":"Checking the invoice…"}</main>;
 const fmt=(n:number)=>money(n,q.currency);
 return <main className="mx-auto max-w-2xl break-words p-5 text-indigo">
   <p className="my-6 font-bold">Konek Business · Private invoice</p>
   <article className="rounded-3xl border bg-white p-6 shadow-sm">
     {q.managementOnly&&<p>Trading name · No business receiving account</p>}<h1 className="text-2xl font-bold">{q.brand}</h1>{q.managementOnly&&<p>Personal legal name · {q.company}</p>}
     <p>{q.company!==q.brand&&q.company+" · "}{q.number}</p><p><span className="inline-block">Issued {q.issued}</span> · <span className="inline-block">Due {q.due}</span></p>
     {q.lines.map((l,i)=><div className="my-4 flex justify-between gap-3 border-b pb-3" key={i}>
       <span>{l.name}<br/>{l.quantity} {l.unit} × {fmt(l.price)} {l.discount>0&&" less "+fmt(l.discount)}</span>
       <b>{fmt(l.price*l.quantity-l.discount)}</b></div>)}
     {(q.discount>0||q.tax>0)&&<p>Invoice discount {fmt(q.discount)} · Tax {fmt(q.tax)}</p>}{(q.delivery>0||q.extra>0)&&<p>Delivery {fmt(q.delivery)} · Other charges {fmt(q.extra)}</p>}
     {Object.entries({Total:q.total,Paid:q.paid,Credits:q.credited}).map(([k,v])=><p key={k} className="my-1 flex flex-wrap justify-between gap-2"><span>{k}</span><b>{fmt(v)}</b></p>)}
     <h2 className="my-4 text-2xl font-bold">{q.balance?"Outstanding "+fmt(q.balance):q.credited?"Settled with credit":"Paid in full"}</h2>
     {q.deposit>0&&<p>Deposit still due {fmt(q.deposit)}</p>}
     <div className="print:hidden">
       {!!q.balance&&<p>Online payments are disabled. Contact the issuing business directly about payment.</p>}
       <button className="my-3 rounded-xl border p-3" disabled={busy} onClick={()=>void update("view")}>Refresh balance and receipts</button>
       {(q.canFollow||q.following)&&<section>
         <p>Test reminders in your Konek inbox · {q.days.map(n=>n===0?"Due date":Math.abs(n)+" days "+(n<0?"before":"after")).join(", ")}</p>
         <button className="my-3 rounded-xl bg-indigo p-3 text-white" disabled={busy} onClick={()=>void update(q.following?"unsubscribe":"subscribe")}>{q.following?"Stop reminders":"Get in-app reminders"}</button>
       </section>}
     </div>
     {q.receipts.map(p=><section key={p.receipt_no} className="my-4 break-inside-avoid border-t pt-4">
       <h3 className="font-bold">Receipt R-{p.receipt_no} · {fmt(p.amount)}</h3>
       <p>{q.brand}</p><p><span className="inline-block">{q.number}</span> · {new Date(p.created_at).toLocaleDateString("en-GB")}</p>
       <p>{p.method} · External payment confirmed by business {p.issuer_role}</p>
       <p>Balance after payment {fmt(p.balance_after)}</p>
     </section>)}
     <button className="mt-3 rounded-xl border p-3 print:hidden" onClick={()=>window.print()}>Print or save PDF</button>
   </article>
 </main>;
}
