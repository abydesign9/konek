"use client";
import {useEffect,useState} from "react";
import type {respond} from "@/lib/books/quote";
import {money} from "@/lib/books/math";
type Quote=Awaited<ReturnType<typeof respond>>;
async function post(token:string,action:string):Promise<Quote>{
 const r=await fetch("/api/review-quote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,action}),cache:"no-store"});
 if(!r.ok)throw Error();
 return r.json();
}
export default function ResponseForm(){
 const [q,set]=useState<Quote>(),[message,say]=useState("Checking the quotation…"),[busy,lock]=useState(false);
 useEffect(()=>{
  let active=true;
  const token=location.hash.slice(1);
  const reload=()=>location.reload();
  window.addEventListener("hashchange",reload);
  post(token,"view").then(data=>{if(active)set(data);}).catch(()=>{if(active)say("This link is unavailable. Ask the business for a current quotation.");});
  return ()=>{active=false;window.removeEventListener("hashchange",reload);};
 },[]);
 async function answer(action:string){
  if(!confirm("Send your response to "+q?.brand+"? You can only respond once."))return;
  lock(true);
  try{set(await post(location.hash.slice(1),action));}
  catch{set(undefined);say("We couldn’t confirm your response. Check with the business before trying again.");}
  finally{lock(false);}
 }
 if(q?.state==="rejected")return <main className="mx-auto max-w-xl p-6 text-indigo">
  <p className="my-6 text-sm font-bold">Ravion Business · Private review</p>
  <h1 className="text-2xl font-bold">Quotation declined</h1>
  <p className="my-3">No invoice was created. Ask {q.brand} for a revised quotation if the terms change.</p>
  <section className="rounded-2xl border bg-white p-8 text-center" role="status">
   <strong>Your response has been recorded.</strong><p className="mt-2">{q.number} · {q.brand}</p>
  </section>
 </main>;
 const fmt=(v:number)=>money(v,q?.currency||"NGN");
 return <main className="mx-auto max-w-2xl break-words p-6 text-indigo">
 <p className="my-6 text-sm font-bold">Ravion Business · Private quotation</p>
 {!q?<p role="status">{message}</p>:<article className="rounded-3xl border bg-white p-6 shadow-sm" style={q.ink?{borderTop:"5px solid "+q.ink}:undefined}>
     {q.logo&&<span role="img" aria-label="Business logo" style={{display:"block",width:144,maxWidth:"100%",height:56,background:"center / contain no-repeat url(data:image/png;base64,"+q.logo+")",printColorAdjust:"exact"}}/>}
     {q.replacementOf&&<p>Replaces {q.replacementOf}</p>}
 {q.managementOnly&&<p>Trading name · No business receiving account</p>}<h1 className="text-2xl font-bold">{q.brand}</h1>{q.managementOnly&&<p>Personal legal name · {q.company}</p>}<p>{q.company} · {q.number} · Valid until {q.due}</p>
 {q.customerOrder&&<p>Customer order · {q.customerOrder}</p>}
     {q.lines.map((l,i)=><div className="my-4 border-b py-4" key={i}><b>{l.name}</b>{l.description&&<p>{l.description}</p>}<p>{l.quantity} {l.unit} × {fmt(l.price)} · Discount {fmt(l.discount)}</p></div>)}
 <p>Overall discount {fmt(q.discount)}</p><p>Net {fmt(q.net)} · Tax {fmt(q.tax)}</p><p>Delivery {fmt(q.delivery)} · Extra {fmt(q.extra)}</p>
 <h2 className="my-4 text-xl font-bold">Total {fmt(q.total)}</h2>{q.deposit>0&&<p>Requested deposit {fmt(q.deposit)}</p>}
 <p className="my-6 whitespace-pre-wrap">{q.terms}</p>
     {q.deliveryTerms&&<p className="my-3 whitespace-pre-wrap"><b>Delivery terms</b><br/>{q.deliveryTerms}</p>}
     {q.paymentTerms&&<p className="my-3 whitespace-pre-wrap"><b>Payment terms</b><br/>{q.paymentTerms}</p>}
     {q.signer&&<p>Authorised by {q.signer}</p>}
     {q.footer&&<p className="my-4 border-t pt-3 text-sm">{q.footer}</p>}
 {q.files?.map((file,i)=><details key={i} className="my-3 rounded-xl border p-4">
   <summary className="cursor-pointer font-bold">{file.label} · Attached text</summary>
   <p className="my-3 whitespace-pre-wrap">{file.content}</p>
   <button className="underline" onClick={()=>{
     const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([file.content],{type:"text/plain;charset=utf-8"}));
     a.download="quotation-"+q.number+"-"+(i+1)+".txt";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   }}>Download text</button>
 </details>)}
 <button className="my-4 rounded-xl border p-3 print:hidden" onClick={()=>window.print()}>Print or save PDF</button>
 {q.state==="sent"?<><p>Respond only if you are authorised to decide for the customer. No payment will be taken.</p>
 <div className="mt-5 flex flex-wrap gap-3 print:hidden"><button disabled={busy} className="rounded-xl bg-indigo p-3 text-white" onClick={()=>void answer("accept")}>Accept quotation</button><button disabled={busy} className="rounded-xl border p-3" onClick={()=>void answer("decline")}>Decline quotation</button></div></>:<p role="status">Quotation {q.state}. Your response has been recorded.</p>}
 </article>}</main>;
}
