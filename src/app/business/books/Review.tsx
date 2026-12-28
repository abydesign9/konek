import {aging} from "@/lib/books/report";
import {money} from "@/lib/books/math";
import type {Doc,Desk} from "@/lib/books/model";

export function Review({data,docs,currency,download,open}:{data:Desk;docs:Doc[];currency:string;download:(rows:(string|number)[][])=>void;open:(id:string)=>void}){
 const labels=["Current","1–30 days","31–60 days","61–90 days","Over 90 days"];
 const byId=new Map(docs.map(d=>[d.id,d]));
 const records=data.payments.filter(p=>byId.has(p.document));
 const totals=new Map<string,number>();
 for(const p of records)if(!p.reversed_at)totals.set(p.document,(totals.get(p.document)||0)+p.amount);
 const refunds=(data.refunds??[]).filter(r=>byId.has(r.document));
 for(const r of refunds)totals.set(r.document,(totals.get(r.document)||0)-r.amount);
 const issues=docs.filter(d=>d.paid!==(totals.get(d.id)||0));
 return <section className="panel">
 <h2>Receivables by age</h2>
 <p className="muted">Matches the document filters below. Includes disputed balances.</p>
 {aging(docs,currency).map((v,i)=><div className="row entry" key={i}>{labels[i]}<b>{money(v,currency)}</b></div>)}
 <h3 className="mt-6">Payment checks</h3>
 <p>{issues.length?issues.length+" mismatches to review.":"Saved amounts match payments after reversals and refunds."} Compare these entries with your external statements.</p>
 {issues.map(d=><button key={d.id} onClick={()=>open(d.id)}>{d.number}</button>)}
 {refunds.length>0&&<div className="entry"><p>External refunds · {money(refunds.reduce((sum,r)=>sum+r.amount,0),currency)}</p>
 <button onClick={()=>download([["Recorded","Invoice","Refund","Reference","Currency","Amount"],...refunds.map(r=>
   [r.created_at,byId.get(r.document)!.number,"RF-"+r.number,r.reference,currency,(r.amount/100).toFixed(2)])])}>Export refunds</button></div>}
 <button className="my-3" disabled={!records.length} onClick={()=>download([["Date (UTC)","Document","Reference","Method","Direction","Currency","Amount","Reversed (UTC)"],...records.map(p=>{
   const d=byId.get(p.document)!;
   return [p.created_at,d.number,p.reference,p.method,d.kind==="invoice"?"In":"Out",currency,(p.amount/100).toFixed(2),p.reversed_at||""];
 })])}>Export payment records</button>
 </section>;
}
