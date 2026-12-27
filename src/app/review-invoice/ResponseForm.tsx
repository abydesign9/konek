"use client";
import {useEffect,useState} from "react";
import type {reviewInvoice} from "@/lib/books/collection";
import {minor,money} from "@/lib/books/math";
type Invoice=Awaited<ReturnType<typeof reviewInvoice>>;
async function post(action:string,testCommand?:object):Promise<Invoice>{
 const token=location.hash.slice(1);
 if(!/^[a-f0-9]{64}$/.test(token))throw Error();
 const res=await fetch("/api/review-invoice",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,action,testCommand})});
 if(!res.ok||location.hash.slice(1)!==token)throw Error();
 return res.json();
}
export default function ResponseForm(){
 const [message,notice]=useState("");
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
 async function simulate(amount:number,reverses:string|null=null){
   if(!q?.simulation||busy)return;
   const expected=q.simulation.balance-q.simulation.excess;
   if(amount<1||(!reverses&&amount>expected)){notice("Enter an amount within the test balance.");return;}
   if(!confirm((reverses?"Reverse ":"Simulate paying ")+money(amount,q.currency)+"? No money will move."))return;
   lock(true);notice("");
   try{
     const next=await post("view",{reference:crypto.randomUUID(),amount,reverses,expected});
     set(next);notice(reverses?"Test reversal saved.":"Test payment recorded.");
   }catch{
     notice("Check the latest test receipts before trying again.");
     try{set(await post("view"));}catch{set(undefined);fail(true);}
   }finally{lock(false);}
 }
 if(!q)return <main className="mx-auto max-w-xl p-8" role="status">{failed?"This invoice link is unavailable. Ask the business for a current link.":"Checking the invoice…"}</main>;
 const fmt=(n:number)=>money(n,q.currency);
 return <main className="buyer-invoice mx-auto max-w-2xl break-words p-5 text-indigo">
   <p className="my-6 font-bold">Konek Business · Private invoice</p>
   <article className="rounded-3xl border bg-white p-6 shadow-sm">
     {q.managementOnly&&<p>Trading name · No business receiving account</p>}<h1 className="text-2xl font-bold">{q.brand}</h1>{q.managementOnly&&<p>Personal legal name · {q.company}</p>}
     <p>{q.company!==q.brand&&q.company+" · "}{q.number}</p><p><span className="inline-block">Issued {q.issued}</span> · <span className="inline-block">Due {q.due}</span></p>
     {q.milestone&&<p className="my-3 rounded-lg bg-indigo/5 p-3">Milestone {q.milestone.position} of {q.milestone.count} · {q.milestone.label} · {q.milestone.quotation}</p>}
     {q.customerOrder&&<p>Customer order · {q.customerOrder}</p>}
     {q.lines.map((l,i)=><div className="my-4 flex flex-wrap justify-between gap-3 border-b pb-3" key={i}>
       <span className="min-w-0">{l.name}{l.description&&<span className="block text-sm">{l.description}</span>}<br/>{l.quantity} {l.unit} × {fmt(l.price)} {l.discount>0&&" less "+fmt(l.discount)}</span>
       <b>{fmt(l.price*l.quantity-l.discount)}</b></div>)}
     {(q.discount>0||q.tax>0)&&<p>Invoice discount {fmt(q.discount)} · Tax {fmt(q.tax)}</p>}{(q.delivery>0||q.extra>0)&&<p>Delivery {fmt(q.delivery)} · Other charges {fmt(q.extra)}</p>}
     {Object.entries({Total:q.total,Paid:q.paid,Credits:q.credited}).map(([k,v])=><p key={k} className="my-1 flex flex-wrap justify-between gap-2"><span>{k}</span><b>{fmt(v)}</b></p>)}
     <h2 className="my-4 text-2xl font-bold">{q.balance?"Outstanding "+fmt(q.balance):q.credited?"Settled with credit":"Paid in full"}</h2>
     {q.deposit>0&&<p>Deposit still due {fmt(q.deposit)}</p>}
     {q.deliveryTerms&&<p className="my-3 whitespace-pre-wrap"><b>Delivery terms</b><br/>{q.deliveryTerms}</p>}
     {q.paymentTerms&&<p className="my-3 whitespace-pre-wrap"><b>Payment terms</b><br/>{q.paymentTerms}</p>}
     {q.footer&&<p className="my-4 border-t pt-3 text-sm">{q.footer}</p>}
     {q.simulation&&<section className="test-checkout print:hidden my-5 rounded-2xl bg-indigo/5 p-5">
       <h2 className="font-bold">Test checkout · {q.number}</h2>
       <p className="mb-3 text-sm">Only you can see these examples. Your invoice and wallets stay unchanged.</p>
       <p className="text-xl font-bold">Test balance {fmt(q.simulation.balance)}</p>
       {q.simulation.excess>0&&<p>The invoice changed. Reverse test receipts to remove the excess of {fmt(q.simulation.excess)}.</p>}
       {q.simulation.balance>0&&<form className="print:hidden" key={q.simulation.events.length} onSubmit={e=>{e.preventDefault();void simulate(minor(String(new FormData(e.currentTarget).get("amount"))));}}>
        <label className="my-3 block">Amount ({q.currency})<input name="amount" required inputMode="decimal" defaultValue={(q.simulation.balance/100).toFixed(2)} className="mt-2 block w-full rounded-xl border p-3"/></label>
        <button disabled={busy} className="rounded-xl bg-indigo px-5 py-3 font-bold text-white">Review test payment</button>
       </form>}
       <p role="status">{message}</p>
       {q.simulation.events.map(e=><div key={e.reference} className="mt-3 border-t py-3">
        <b>{e.reverses?"Test reversal":"Test receipt"} · {fmt(e.amount)}</b>
        <p className="text-sm">{new Date(e.created_at).toLocaleString("en-GB")} · {e.reference}</p>
        {e.reverses?<p>Reverses {e.reverses}</p>:!q.simulation?.events.some(x=>x.reverses===e.reference)&&<button className="mt-2 underline print:hidden" disabled={busy} onClick={()=>void simulate(e.amount,e.reference)}>Reverse test payment</button>}
       </div>)}
     </section>}
     <div className="print:hidden">
       {!!q.balance&&<p>Real online payments are disabled. Contact the issuing business directly about payment.</p>}
       <button className="my-3 rounded-xl border p-3" disabled={busy} onClick={()=>void update("view")}>Refresh balance and receipts</button>
       {(q.canFollow||q.following)&&<section>
         <p>Test reminders in your Konek inbox · {q.days.map(n=>n===0?"Due date":Math.abs(n)+" days "+(n<0?"before":"after")).join(", ")}</p>
         <button className="my-3 rounded-xl bg-indigo p-3 text-white" disabled={busy} onClick={()=>void update(q.following?"unsubscribe":"subscribe")}>{q.following?"Stop reminders":"Get in-app reminders"}</button>
       </section>}
     </div>
     {q.receipts.map(p=><section key={p.receipt_no} className="my-4 break-inside-avoid border-t pt-4">
       <h3 className="font-bold">Receipt R-{p.receipt_no} · {fmt(p.amount)}</h3>
       <p>{q.brand}</p>{q.brand!==q.company&&<p>{q.company}</p>}
       {q.milestone&&<p>Milestone {q.milestone.position} of {q.milestone.count} · {q.milestone.label}</p>}
       <p><span className="inline-block">{q.number}</span> · {new Date(p.created_at).toLocaleDateString("en-GB")}</p>
       <p>{p.method} · External payment confirmed by business {p.issuer_role}</p>
       <p>Balance after payment {fmt(p.balance_after)}</p>
       <button className="my-3 rounded-xl border px-4 py-2 print:hidden" onClick={e=>{
         const receipt=e.currentTarget.closest("section")!;
         receipt.classList.add("receipt-only");
         try{window.print();}finally{receipt.classList.remove("receipt-only");}
       }}>Print receipt R-{p.receipt_no}</button>
     </section>)}
     <button className="mt-3 rounded-xl border p-3 print:hidden" onClick={()=>window.print()}>Print or save PDF</button>
   </article>
 </main>;
}
