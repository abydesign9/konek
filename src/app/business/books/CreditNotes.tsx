import {type Doc,type CreditNote,type Refund} from "@/lib/books/model";
import {outstanding} from "@/lib/books/balances";
import {minor,money} from "@/lib/books/math";
import {useState} from "react";
import type {Run} from "./Compose";

export function CreditNotes({invoice:d,notes,canIssue,run,refunds}:{refunds:Refund[];invoice:Doc;notes:CreditNote[];canIssue:boolean;run:Run}){
 const entries=notes.filter(n=>n.document===d.id);
 const format=(n:number)=>money(n,d.currency);
 if(!entries.length&&(!canIssue||!outstanding(d)))return null;
 return <section className="panel">
   <h3>Credit notes</h3>
   {canIssue&&outstanding(d)>0&&<details><summary>Issue a credit note</summary>
     <CreditReview key={d.id+":"+outstanding(d)} invoice={d} run={run}/>
   </details>}
   {entries.map(n=>{
     const original=entries.find(x=>x.id===n.reverses),reversal=entries.find(x=>x.reverses===n.id);
     return <article className="entry" key={n.id}>
       <strong>{d.body.brand} · {original?"Reversal of CN-"+original.number:"Credit note"} · CN-{n.number}</strong>
       <p>{d.body.contact} · {d.number} · {new Date(n.created_at).toLocaleDateString("en-GB")}</p>
       <p>{format(n.amount)} · {n.reason}</p>
       <p>Balance after entry {format(n.balance_after)} {reversal&&" · Reversed by CN-"+reversal.number}</p>
       <div className="bar"><button onClick={e=>{
         const node=e.currentTarget.closest("article")!;
         node.classList.add("printable","credit-print");
         try{window.print();}finally{node.classList.remove("printable","credit-print");}
       }}>Print credit record</button>
       {refunds.some(r=>r.credit===n.id)&&<span>Linked to external refund</span>}
       {canIssue&&!original&&!reversal&&!refunds.some(r=>r.credit===n.id)&&<ReverseEntry title="Reverse credit" record={d.number+" · CN-"+n.number}
         amount={format(n.amount)} submit={reason=>void run({action:"reverseCredit",id:d.id,note:n.id,reason})}/>}</div>
     </article>;
   })}
 </section>;
}

function CreditReview({invoice,run}:{invoice:Doc;run:Run}){
 const [raw,setAmount]=useState(""),[reason,setReason]=useState(""),[review,show]=useState(false);
 const amount=minor(raw),balance=outstanding(invoice);
 const valid=amount>0&&amount<=balance;
 return <form className="rv-confirm-panel" onSubmit={e=>{
  e.preventDefault();
  if(!valid||!reason.trim())return;
  if(!review){show(true);return;}
  show(false);
  void run({action:"credit",id:invoice.id,amount,reason:reason.trim()});
 }}>
  <h3>{review?"Review credit":"Issue credit note"}</h3>
  <p>A credit reduces the amount the customer owes. No money moves and stock stays unchanged.</p>
  <label>Invoice<input readOnly value={invoice.number}/></label>
  <label>Reason shown to customer<input name="reason" maxLength={300} required readOnly={review} value={reason} onChange={e=>setReason(e.target.value)}/></label>
  <label>Credit amount · {invoice.currency}<input inputMode="decimal" name="amount" required readOnly={review} placeholder="0.00" value={raw} onChange={e=>setAmount(e.target.value)}/></label>
  {raw&&!valid&&<p role="alert">Enter a positive amount up to {money(balance,invoice.currency)} with at most two decimal places.</p>}
  <label>Remaining balance<output aria-live="polite">{money(valid?balance-amount:balance,invoice.currency)}</output></label>
  {review&&<p role="status">Credit {money(amount,invoice.currency)} against {invoice.number} for {invoice.body.contact}?</p>}
  {review&&<button type="button" onClick={()=>show(false)}>Edit credit</button>}
  <button className="primary" type="submit" disabled={!valid||!reason.trim()}>{review?"Confirm credit":"Review credit"}</button>
 </form>;
}

export function ReverseEntry({title,record,amount,submit}:{title:string;record:string;amount:string;submit:(reason:string)=>void}){
 const [reason,change]=useState("");
 const [review,show]=useState(false);
 return <details className="mt-3" onToggle={e=>{if(!e.currentTarget.open){change("");show(false);}}}>
   <summary>{title}</summary>
   <div className="rv-confirm-panel">
     <strong>{record}</strong>
     <p>Reversing this entry will add {amount} back to the outstanding balance. The original record stays in the history. No money will move.</p>
     {review?<><p role="status" className="break-words">Reason · {reason.trim()}</p>
       <div className="bar"><button type="button" onClick={()=>show(false)}>Edit reason</button>
         <button type="button" className="primary" onClick={()=>submit(reason.trim())}>Confirm reversal</button></div>
     </>:<><label>Reason for reversal<input required maxLength={300} value={reason} onChange={e=>change(e.target.value)}/></label>
       <button type="button" disabled={!reason.trim()} onClick={()=>show(true)}>Review reversal</button></>}
   </div>
 </details>;
}
