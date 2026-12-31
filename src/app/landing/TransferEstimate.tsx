"use client";
import Link from "next/link";
import {useEffect,useState} from "react";

type Side="send"|"receive";
type Quote={gross:number;net:number;fee:number;rate:number;expires:number;rounded:boolean;simulation:boolean};
const corridor="GBP → NGN";
const format=(minor:number,currency:string)=>new Intl.NumberFormat("en-GB",{style:"currency",currency}).format(minor/100);
const next=encodeURIComponent("/wallet/money?tab=International&records=original");
const input="mt-2 block min-h-12 w-full min-w-0 rounded-xl border border-indigo/20 bg-background px-3 text-base text-indigo";
export default function TransferEstimate(){
 const [route,select]=useState(corridor),[side,setSide]=useState<Side>("send"),[raw,setRaw]=useState("");
 const [quote,setQuote]=useState<Quote>(),[message,say]=useState(""),[attempt,retry]=useState(0);
 const [remaining,time]=useState(0);
 const supported=route===corridor;
 function change(direction:Side,value:string){
  if(direction===side&&value===raw)return;
  setSide(direction);setRaw(value);setQuote(undefined);say("");
 }
 useEffect(()=>{
  if(!supported||!raw||!/^\d{1,8}(?:\.\d{1,2})?$/.test(raw)||Number(raw)<=0)return;
  const ctrl=new AbortController();
  let active=true;
  const start=setTimeout(async()=>{
   const deadline=setTimeout(()=>ctrl.abort(),8000);
   try{
    const r=await fetch("/api/public/estimate",{cache:"no-store",headers:{"x-transfer-estimate":"GB-NG|"+side+"|"+raw},signal:ctrl.signal});
    const q=await r.json();
    if(!active)return;
    if(!r.ok){say(r.status===503?"No quote available for this route. Check back later.":q.error||"Pricing unavailable.");return;}
    if(q.simulation!==true||q.gross*q.rate!==q.net||q.expires>Date.now()+310000||![q.gross,q.net,q.rate,q.expires].every(v=>Number.isSafeInteger(v)&&v>0)||!Number.isSafeInteger(q.fee)||q.fee<0||q.expires<=Date.now())throw Error();
    time(Math.ceil((q.expires-Date.now())/1000));setQuote(q);
   }catch{if(active)say("Couldn’t load pricing. Check your connection and try again.");}
   finally{clearTimeout(deadline);}
  },450);
  return ()=>{active=false;clearTimeout(start);ctrl.abort();};
 },[supported,raw,side,attempt]);
 useEffect(()=>{
  if(!quote)return;
  function check(){
   if(!quote)return;
   const left=Math.ceil((quote.expires-Date.now())/1000);
   if(left<=0){setQuote(undefined);say("Estimate expired. Refresh to check the latest rate.");}
   else time(left);
  }
  const id=setInterval(check,1000);
  document.addEventListener("visibilitychange",check);
  return ()=>{clearInterval(id);document.removeEventListener("visibilitychange",check);};
 },[quote]);
 function continueTransfer(){
  try{
   sessionStorage.removeItem("rv.family.amount");
   if(quote&&quote.expires>Date.now())sessionStorage.setItem("rv.family.amount",JSON.stringify({minor:quote.gross,until:Date.now()+600000}));
  }catch{/* Storage is optional. The Send page still works without it. */}
 }
 const invalid=raw&&(!/^\d{1,8}(?:\.\d{1,2})?$/.test(raw)||Number(raw)<=0);
 return <section id="transfer-estimate" aria-labelledby="transfer-title" className="rv-calc">
 <h2 id="transfer-title">Transfer calculator</h2>

 <details><summary>United Kingdom → Nigeria</summary>
     <input type="search" aria-label="Search currency" placeholder="Search currency" list="routes" className={input} value={route} onFocus={e=>e.target.select()} onChange={e=>{select(e.target.value);change("send","");}}/>
    <datalist id="routes"><option value={corridor} label="United Kingdom to Nigeria"/></datalist>
</details>
    {(["send","receive"] as const).map(k=><label key={k} className="rv-amount">{k==="send"?"You send":"Recipient gets"}
    <strong>{k==="send"?"GBP":"NGN"}</strong><input inputMode="decimal" autoComplete="off" aria-label={k==="send"?"You send · GBP":"Recipient gets · NGN"} disabled={!supported} aria-describedby="price-note" placeholder="0.00" maxLength={11} value={k===side?raw:quote?((k==="send"?quote.gross:quote.net)/100).toFixed(2):""} onFocus={e=>e.target.select()} onChange={e=>change(k,e.target.value)}/>
   </label>)}
   <div id="price-note" className="text-sm leading-6" role="status">{!supported?"Choose United Kingdom to Nigeria from the list.":!raw?"Enter either amount for a test estimate. This calculator doesn’t move money.":invalid?"Enter a positive amount with up to two decimal places.":message||(quote?"Test estimate · No money will move.":"Checking pricing…")}</div>
   {message&&<button className="min-h-11 font-semibold underline" onClick={()=>{say("");retry(attempt+1);}}>Refresh estimate</button>}
   {quote&&<>
    <dl className="space-y-2 rounded-xl bg-background p-4 text-sm">{[["£1 equals",format(quote.rate*100,"NGN")],["Fee added",format(quote.fee,"GBP")],["Recipient gets",format(quote.net,"NGN")],["Total payable",format(quote.gross+quote.fee,"GBP")]].map(([k,v])=><div key={k} className="flex flex-wrap justify-between gap-1"><dt>{k}</dt><dd className="font-bold">{v}</dd></div>)}</dl>
    <p className="text-sm">{quote.rounded&&"Rounded up to the nearest penny to cover your requested amount. "}Expires in {Math.floor(remaining/60)}m {remaining%60}s. Continue to keep just the GBP amount in this tab for ten minutes. We’ll refresh pricing after sign-in. New Personal accounts are currently for Nigerian residents.</p>
   </>}

 {quote?<div className="rv-actions"><Link className="rv-pill" onClick={continueTransfer} href={"/login?next="+next}>Send money in test mode</Link><Link onClick={continueTransfer} href={"/signup?next="+next}>Register</Link></div>:<Link className="rv-pill" href="/personal/transfers#check-1">How transfers work →</Link>}
 </section>
}
