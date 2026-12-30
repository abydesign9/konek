"use client";
import {useEffect,useState} from "react";
import type {reviewInvoice} from "@/lib/books/collection";
import {scheduledDate} from "@/lib/books/invoiceReview";
import {minor,money} from "@/lib/books/math";
type Invoice=Awaited<ReturnType<typeof reviewInvoice>>;
async function post(action:string,testCommand?:object):Promise<Invoice>{
 const token=location.hash.slice(1);
 if(!/^[a-f0-9]{64}(?:\.[a-f0-9]{64})?$/.test(token))throw Error();
 const res=await fetch("/api/review-invoice",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,action,testCommand})});
 if(!res.ok||location.hash.slice(1)!==token)throw Error();
 return res.json();
}
export default function ResponseForm(){
 const [method,choose]=useState("card");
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
 async function simulate(amount:number,adapter:string,scenario?:string,reverses:string|null=null,resolves:string|null=null){
   if(!q?.simulation||busy)return;
   const expected=q.simulation.balance-q.simulation.excess;
   if(amount<1||(!reverses&&scenario!=="reject"&&amount>expected)){
     notice("Enter an amount within the test balance.");return;
   }
   const label=reverses?"Reverse":resolves?(scenario==="receive"?"Confirm":"Reject"):adapter==="transfer"?"Start":"Try";
   if(!confirm(label+" test payment of "+money(amount,q.currency)+"? No money will move."))return;
   lock(true);notice("");
   try{
     const reference=crypto.randomUUID();
     const next=await post("view",{reference,amount,reverses,expected,adapter,scenario,resolves});
     const event=next.simulation?.events.find(x=>x.reference===reference);
     set(next);notice(!event?"Refresh the payment history.":reverses?"Test reversal saved.":event.outcome==="pending"?
       "Transfer pending. No money has moved.":event.outcome==="failed"?"Test payment declined. Your balance is unchanged.":"Test payment confirmed.");
   }catch{
     notice("Check the latest test receipts before trying again.");
     try{set(await post("view"));}catch{set(undefined);fail(true);}
   }finally{lock(false);}
 }
 if(!q)return <main className="mx-auto max-w-xl p-8" role="status">{failed?"This invoice link is unavailable. Ask the business for a current link.":"Checking the invoice…"}</main>;
 const fmt=(n:number)=>money(n,q.currency);
 const returned=(q.refunds??[]).reduce((sum,r)=>sum+r.amount,0);
 return <main className="buyer-invoice mx-auto max-w-2xl break-words p-5 text-indigo">
   <p className="my-6 font-bold">Raviion Business · {q.receiptOnly?"Receipt verification":"Private invoice"}</p>
   <article data-typeface={q.typeface} data-spacing={q.spacing} className="rounded-3xl border bg-white p-6 shadow-sm" style={q.ink?{borderTop:"5px solid "+q.ink}:undefined}>

     {q.logo&&<span role="img" aria-label="Business logo" style={{display:"block",width:144,maxWidth:"100%",height:56,background:"center / contain no-repeat url(data:image/png;base64,"+q.logo+")",printColorAdjust:"exact"}}/>}
     {q.replacementOf&&<p>Replaces {q.replacementOf}</p>}
     {q.managementOnly&&<p>Trading name · No business receiving account</p>}<h1 className="text-2xl font-bold">{q.brand}</h1>{q.managementOnly&&<p>Personal legal name · {q.company}</p>}{!q.managementOnly&&q.company!==q.brand&&<p>Legal name · {q.company}</p>}
     <p>{q.number}</p><p><span className="inline-block">Issued {q.issued}</span> · <span className="inline-block">Due {q.due}</span></p>
     {q.milestone&&<p className="my-3 rounded-lg bg-indigo/5 p-3">Milestone {q.milestone.position} of {q.milestone.count} · {q.milestone.label} · {q.milestone.quotation}</p>}
     {q.salesOrder&&<p>Sales order · {q.salesOrder}</p>}
     {q.customerOrder&&<p>Customer order · {q.customerOrder}</p>}
     {q.lines.map((l,i)=><div className="my-4 flex flex-wrap justify-between gap-3 border-b pb-3" key={i}>
       <span className="min-w-0">{l.name}{l.description&&<span className="block text-sm">{l.description}</span>}<br/>{l.quantity} {l.unit} × {fmt(l.price)} {l.discount>0&&" less "+fmt(l.discount)}</span>
       <b>{fmt(l.price*l.quantity-l.discount)}</b></div>)}
     {(q.discount>0||q.tax>0)&&<p>Invoice discount {fmt(q.discount)} · Tax {fmt(q.tax)}</p>}{(q.delivery>0||q.extra>0)&&<p>Delivery {fmt(q.delivery)} · Other charges {fmt(q.extra)}</p>}
     {Object.entries({Total:q.total,Paid:q.paid,Credits:q.credited}).map(([k,v])=><p key={k} className="my-1 flex flex-wrap justify-between gap-2"><span>{k==="Paid"&&returned?"Paid after refunds":k}</span><b>{fmt(v)}</b></p>)}
     <h2 className="my-4 text-2xl font-bold">{q.balance?"Outstanding "+fmt(q.balance):returned===q.total?"Refunded in full":q.credited?"Settled with credit":"Paid in full"}</h2>
     {returned>0&&<p className="mb-3 text-sm">Refunds of {fmt(returned)} are already included in credits and deducted from payments. They do not increase the outstanding balance.</p>}
     {!!q.files?.length&&<section className="my-4 rounded-xl border p-4"><h3 className="font-bold">Shared attachments ({q.files.length})</h3>
       {q.files.map((file,i)=><details key={i} className="mt-2"><summary className="cursor-pointer py-2">{file.label}</summary><pre className="whitespace-pre-wrap break-words">{file.content}</pre></details>)}
     </section>}
     {q.requestedDeposit>0&&<p>Deposit requested {fmt(q.requestedDeposit)} · Applied from payments {fmt(q.appliedDeposit)}</p>}
     {q.deposit>0&&<p>Deposit still due {fmt(q.deposit)}</p>}
     {q.deliveryTerms&&<p className="my-3 whitespace-pre-wrap"><b>Delivery terms</b><br/>{q.deliveryTerms}</p>}
     {q.paymentTerms&&<p className="my-3 whitespace-pre-wrap"><b>Payment terms</b><br/>{q.paymentTerms}</p>}
     {q.corrections?.map(x=><p key={x.revision} className="my-3 border-t pt-3"><b>Correction {x.revision} · {x.field==="customerOrder"?"Customer order":"Delivery terms"}</b><br/>{x.value}<br/>{new Date(x.created_at).toLocaleDateString("en-GB")}</p>)}
     {q.signer&&<p>Authorised by {q.signer}</p>}
     {q.footer&&<p className="my-4 border-t pt-3 text-sm">{q.footer}</p>}
     {q.simulation&&<section className="test-checkout print:hidden my-5 rounded-2xl bg-indigo/5 p-5">
       <h2 className="font-bold">Test checkout · {q.number}</h2>
       <p className="mb-3 text-sm">{q.simulation.guest?"Guest test link. Anyone with this test link can see its test history.":"Only you can see these examples."} Your invoice and wallets stay unchanged.</p>
       <p className="my-2 text-sm">Test payee · {q.company||"Unavailable"} · {q.number}<br/>Select a sample method. Never send funds or use bank details.</p>
       <p className="text-xl font-bold">Test balance {fmt(q.simulation.balance)}</p>
       {q.simulation.excess>0&&<p>The invoice changed. Reverse test receipts to remove the excess of {fmt(q.simulation.excess)}.</p>}
       {q.simulation.pending?<div className="my-4 rounded-xl border bg-white p-4">
         <b>Bank transfer pending · {fmt(q.simulation.pending.amount)}</b>
         <p className="my-2 text-sm">Test reference · {q.simulation.pending.reference.slice(0,8).toUpperCase()}</p>
         <p className="my-3 text-sm">Choose a bank response to finish this test. No transfer is required.</p>
         <div className="flex flex-wrap gap-2">{(["receive","reject"] as const).map(result=>{
           const transfer=q.simulation!.pending!;
           return <button key={result} disabled={busy||result==="receive"&&transfer.amount>q.simulation!.balance}
             className="rounded-xl border p-3 font-bold" onClick={()=>void simulate(transfer.amount,"transfer",result,null,transfer.reference)}>
             {result==="receive"?"Confirm receipt":"Reject transfer"}</button>;
         })}</div>
       </div>:q.simulation.balance>0&&<form className="print:hidden" key={q.simulation.events.length} onSubmit={e=>{
         e.preventDefault();const form=new FormData(e.currentTarget);
         void simulate(minor(String(form.get("amount"))),method,form.get("scenario")?.toString());
       }}>
         <label className="my-3 block">Test payment method<select name="adapter" className="mt-1 block w-full rounded-xl border bg-white p-3"
           value={method} onChange={e=>{choose(e.target.value);notice("");}}>
           <option value="card">Card</option><option value="transfer">Bank transfer</option><option value="wallet">Test wallet</option>
         </select></label>
         {method==="card"&&<label className="block">Test card<select name="scenario" className="mt-1 block w-full rounded-xl border bg-white p-3">
           <option value="approve">Approved card · 4242</option><option value="decline">Declined card · 0002</option></select></label>}
         {method==="transfer"&&<p className="text-sm">This test starts pending. You can confirm or reject the transfer here.</p>}
         <label className="my-3 block">Amount ({q.currency})<input name="amount" required inputMode="decimal" defaultValue={(q.simulation.balance/100).toFixed(2)} className="mt-2 block w-full rounded-xl border p-3"/></label>
         <button disabled={busy} className="rounded-xl bg-indigo px-5 py-3 font-bold text-white">Review test payment</button>
       </form>}
       <p role="status" className="my-3 font-semibold">{message}</p>
       {q.simulation.events.slice().reverse().map(e=><div key={e.reference} className="mt-3 border-t py-3">
         <b>{e.reverses?"Test reversal":e.outcome==="pending"?"Transfer initiated":e.outcome==="failed"?"Test declined":"Test receipt"} · {fmt(e.amount)}</b>
         <p className="text-sm">{e.adapter==="transfer"?"Bank transfer":e.adapter==="card"?"Card":"Wallet"} · {new Date(e.created_at).toLocaleString("en-GB")} · {e.reference.slice(0,8).toUpperCase()}</p>
         {e.outcome==="confirmed"&&!e.reverses&&<details className="my-2 text-sm"><summary className="cursor-pointer font-bold">Check test receipt</summary>
           <p>Simulation only · {q.number} · {q.company||"Unavailable"}</p>
           <p>{q.simulation!.events.some(x=>x.reverses===e.reference)?"Reversed":"Confirmed"} · {fmt(e.amount)}</p>
           <p className="break-all">{e.reference}</p>
           <button className="underline" onClick={()=>void update("view")} disabled={busy}>Verify against test history</button>
         </details>}
         {e.resolves&&<p>For transfer {e.resolves.slice(0,8).toUpperCase()}</p>}
         {e.reverses?<p>Reverses {e.reverses.slice(0,8).toUpperCase()}</p>:e.outcome==="confirmed"&&!q.simulation?.events.some(x=>x.reverses===e.reference)&&
           <button disabled={busy||!!q.simulation?.pending} className="mt-2 underline print:hidden" onClick={()=>void simulate(e.amount,e.adapter,undefined,e.reference)}>Reverse test payment</button>}
       </div>)}
     </section>}
     <div className="print:hidden">
       {!!q.balance&&<p>Real online payments are disabled. Contact the issuing business directly about payment.</p>}
       <button className="my-3 rounded-xl border p-3" disabled={busy} onClick={()=>void update("view")}>Refresh balance and receipts</button>
       {(q.canFollow||q.following)&&<section>
         <p>{q.following?"In-app reminders enabled":"Optional in-app reminders"} · {q.days.map(n=>scheduledDate(q.due,n)).join(", ")} UTC</p>
         <button className="my-3 rounded-xl bg-indigo p-3 text-white" disabled={busy} onClick={()=>void update(q.following?"unsubscribe":"subscribe")}>{q.following?"Stop reminders":"Get in-app reminders"}</button>
       </section>}
     </div>
     {q.refunds?.map(r=><section key={r.number} className="my-4 break-inside-avoid border-t pt-4">
       <h3 className="font-bold">External refund RF-{r.number} · {fmt(r.amount)}</h3>
       <p>{q.brand} · {q.number} · Receipt R-{r.receipt_no}</p>
       <p>{new Date(r.created_at).toLocaleDateString("en-GB")} · Included in credits and net payments.</p>
       <button className="my-3 rounded-xl border px-4 py-2 print:hidden" onClick={e=>{
         const receipt=e.currentTarget.closest("section")!;receipt.classList.add("receipt-only");
         try{window.print();}finally{receipt.classList.remove("receipt-only");}
       }}>Print refund RF-{r.number}</button>
     </section>)}
     {q.receipts.length>0&&<h2 className="mt-6 text-xl font-bold">Payment history</h2>}
     {q.receipts.map(p=><section key={p.receipt_no} className="my-4 break-inside-avoid border-t pt-4">
       <h3 className="font-bold">Receipt R-{p.receipt_no} · {fmt(p.amount)}</h3>
       <p>{q.brand}</p>{q.brand!==q.company&&<p>{q.company}</p>}
       {q.milestone&&<p>Milestone {q.milestone.position} of {q.milestone.count} · {q.milestone.label}</p>}
       <p><span className="inline-block">{q.number}</span> · {new Date(p.created_at).toLocaleDateString("en-GB")}</p>
       <p>{p.method} · External payment confirmed by business {p.issuer_role}</p>
       <p>Balance after payment {fmt(p.balance_after)}</p>
       {q.refunds?.some(r=>r.receipt_no===p.receipt_no)&&<p>Net payment after refunds <strong>{fmt(p.amount-q.refunds.filter(r=>r.receipt_no===p.receipt_no).reduce((n,r)=>n+r.amount,0))}</strong></p>}
       {q.refunds?.filter(r=>r.receipt_no===p.receipt_no).map(r=><p key={r.number}>Later refund RF-{r.number} · {fmt(r.amount)}</p>)}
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
