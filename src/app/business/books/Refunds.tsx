import {useState} from "react";
import type {Doc,Payment,Refund} from "@/lib/books/model";
import {minor,money} from "@/lib/books/math";
import {Field,type Run} from "./Compose";

export function Refunds({d,payments,refunds,cash,run}:{d:Doc;payments:Payment[];refunds:Refund[];cash:boolean;run:Run}){
 const [selection,select]=useState("");
 const fmt=(amount:number)=>money(amount,d.currency);
 const available=payments.filter(p=>!p.reversed_at).map(p=>({...p,remaining:p.amount-
   refunds.filter(r=>r.payment===p.id).reduce((n,r)=>n+r.amount,0)})).filter(p=>p.remaining>0);
 const chosen=available.find(p=>p.id===selection)??available[0];
 if(!refunds.length&&(!cash||!chosen))return null;
 return <section className="panel">
   <h3>External refunds</h3>
   {cash&&chosen&&<details><summary>Document a completed refund</summary>
     <p>Only record money you’ve already returned outside this workspace. This reduces net receipts and creates a matching credit. The amount still due stays the same.</p>
     <form key={chosen.id+":"+chosen.remaining} onSubmit={e=>{
       e.preventDefault();
       const form=new FormData(e.currentTarget),amount=minor(String(form.get("amount")));
       if(amount<1||amount>chosen.remaining)return alert("Enter an amount within the refundable balance.");
       if(confirm("Document "+fmt(amount)+" returned against R-"+chosen.receipt_no+"? This permanent record will not transfer money."))
         void run({action:"refund",id:d.id,payment:chosen.id,confirmed:form.has("confirmed"),amount,reference:form.get("reference"),reason:form.get("reason")});
     }}>
       <label>Original receipt<select value={chosen.id} onChange={e=>select(e.target.value)}>{available.map(p=>
         <option key={p.id} value={p.id}>R-{p.receipt_no} · {fmt(p.remaining)} available</option>)}</select></label>
       <p role="status">Original payment {fmt(chosen.amount)} · Already returned {fmt(chosen.amount-chosen.remaining)} · Available to document {fmt(chosen.remaining)}</p>
       <div className="fields">
        <Field label="Amount returned" name="amount" type="money" required/>
        <Field label="External refund reference" name="reference" max={100} required/>
        <Field label="Reason printed on the business copy" name="reason" max={300} required/>
       </div>
       <label><input type="checkbox" name="confirmed" required/>I verified the completed refund.</label>
       <button className="primary mt-3">Record refund</button>
     </form>
   </details>}
   {refunds.map(r=><article key={r.credit} className="entry">
     <strong>{d.body.brand} · Refund RF-{r.number}</strong>
     <p>{d.body.contact} · {d.number} · Receipt R-{payments.find(p=>p.id===r.payment)?.receipt_no}</p>
     <p>{new Date(r.created_at).toLocaleDateString("en-GB")} · {fmt(r.amount)} · {r.reason}</p>
     <p>Refund completed externally · {r.reference}</p>
     <button onClick={e=>{
       const node=e.currentTarget.closest("article")!;
       node.classList.add("printable","credit-print");
       try{window.print();}finally{node.classList.remove("printable","credit-print");}
     }}>Print refund RF-{r.number}</button>
   </article>)}
 </section>;
}
