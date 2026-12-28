import {type Doc,type CreditNote,type Refund} from "@/lib/books/model";
import {outstanding} from "@/lib/books/balances";
import {minor,money} from "@/lib/books/math";
import {Field,type Run} from "./Compose";

export function CreditNotes({invoice:d,notes,canIssue,run,refunds}:{refunds:Refund[];invoice:Doc;notes:CreditNote[];canIssue:boolean;run:Run}){
 const entries=notes.filter(n=>n.document===d.id);
 const format=(n:number)=>money(n,d.currency);
 if(!entries.length&&(!canIssue||!outstanding(d)))return null;
 return <section className="panel">
   <h3>Credit notes</h3>
   {canIssue&&outstanding(d)>0&&<details><summary>Issue a credit note</summary>
     <p>Reduce the amount due by up to {format(outstanding(d))}. No refund or stock movement will be recorded.</p>
     <form onSubmit={e=>{
       e.preventDefault();
       const f=new FormData(e.currentTarget),amount=minor(String(f.get("amount")));
       if(amount<=0||amount>outstanding(d))return alert("Enter an amount within the outstanding balance.");
       if(confirm("Credit "+format(amount)+" against "+d.number+"?"))void run({action:"credit",id:d.id,amount,reason:f.get("reason")});
     }}><div className="fields"><Field name="amount" type="money" label={"Credit · "+d.currency} required/>
       <Field name="reason" label="Reason shown to customer" max={300} required/></div><button>Confirm credit</button></form>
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
       {canIssue&&!original&&!reversal&&!refunds.some(r=>r.credit===n.id)&&<button onClick={()=>{
         const reason=prompt("Why reverse this credit? This will restore "+format(n.amount)+" to the balance.");
         if(reason?.trim())void run({action:"reverseCredit",id:d.id,note:n.id,reason});
       }}>Reverse credit</button>}</div>
     </article>;
   })}
 </section>;
}
