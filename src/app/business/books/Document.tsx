import {useClock} from "@/lib/useClock";
import {businessFetch} from "@/lib/business/scopedFetch";
import {OrderPanel,FulfilmentPanel} from "./Orders";
import {QuoteFiles} from "./QuoteFiles";
import {useState} from "react";
import {buyerInvoice,quoteHistory} from "@/lib/books/presentation";
import type {CSSProperties} from "react";
import {generationReasons,type Desk,type Doc,type Payment,editor,cashier,reviewer,status,today} from "@/lib/books/model";
import {adjusted,outstanding} from "@/lib/books/balances";
import {Milestones,MilestoneHistory} from "./Milestones";
import {Collections} from "./Collections";
import {Refunds} from "./Refunds";
import {CreditNotes,ReverseEntry} from "./CreditNotes";
import {minor,money} from "@/lib/books/math";
import {Procurement,Expense,TestPlan} from "./Operations";
import {Field,Select,names,type Run} from "./Compose";

export default function Document({data,d,p,run,open}:{data:Desk;d:Doc;p?:Payment;run:Run;open:(id:string)=>void}){
 const clock=useClock();
 const [copy,showCopy]=useState("");
 const [channel,setChannel]=useState("email");
 const [billing,selectBilling]=useState("Single invoice");
 const [frequency,choose]=useState("monthly");
 const failures=(data.generationFailures??[]).filter(x=>x.series===d.id);
 const retry=failures.some(x=>x.cycle===d.next_issue);
 const cycles=data.documents.filter(x=>x.series===d.id);
 const b=d.body, sale=d.kind==="invoice",po=d.kind==="purchase",pay=d.kind==="payroll",issued=d.state==="issued";
 const control=data.operations?.oversight;
 const closure=control?.closures?.find(x=>x.document===d.id);
 const tasks=control?.followUps?.filter(x=>x.document===d.id)||[];
 const dispatched=(data.fulfilments||[]).filter(x=>x.document===d.id&&x.kind==="dispatch").reduce((n,x)=>n+x.quantity,0);
 const label=status(d).replaceAll("_"," ");
 const fmt=(v:number)=>money(v===0?0:v,d.currency),balance=outstanding(d);
 const enabled=data.plan==="standard",edit=enabled&&editor(data.role),cash=enabled&&cashier(data.role),review=enabled&&reviewer(data.role);
 const changes=(data.corrections??[]).filter(x=>x.document===d.id);
 const refunds=(data.refunds??[]).filter(x=>x.document===d.id);
 const replaced=data.documents.find(x=>x.replaces===d.id);
 const payments=data.payments.filter(x=>x.document===d.id);
 const source=data.documents.find(x=>x.id===(d.source||d.series)),children=data.documents.filter(x=>x.source===d.id);
 const milestones=children.filter(child=>child.body.milestone);
 const accepted=edit&&d.kind==="quote"&&d.state==="accepted"&&!children.length;
 const activeBuyer=data.contacts.some(c=>c.id===d.contact&&!c.archived);
 const canStage=accepted&&activeBuyer&&b.deposit<d.total&&d.total>=2&&b.lines.every(l=>data.items.some(i=>i.id===l.item&&i.kind==="service"));
 const earned=adjusted(d).incentive;
 const action=(name:string,label:string)=><button onClick={()=>{if(confirm(label+" · "+d.number+"?"))void run({action:name,id:d.id});}}>{label}</button>;
 const color=b.ink?b.ink:b.accent==="Emerald"?"#02634c":b.accent==="Navy"?"#122445":"#4333bb";
 const row=(title:string,value:number)=><div className="row entry"><span>{title}</span><strong>{fmt(value)}</strong></div>;
 return <>
 <section className="rv-surface no-print mb-4">
  <div className="row"><h2>{p?"Payment record":d.number}</h2><span className="pill">{label}</span></div>
  <p>{b.contact} · {d.currency} · {d.issued}</p>
  {!p&&issued&&<div className="rv-actions my-3"><strong>{sale?"Outstanding":"Remaining"} · {fmt(balance)}</strong>
    {cash&&!d.disputed&&balance>0&&<a className="rv-ctl" href="#external-payment">Record payment</a>}
    {payments.length>0&&<a className="rv-ctl" href="#document-payments">Payment history ({payments.length})</a>}
  </div>}
 </section>
 {sale&&issued&&cashier(data.role)&&!p&&<InvoiceCase key={d.id+String(d.disputed)} invoice={d} run={run} writable={cash}/>}
 <div className="bar"><button onClick={()=>window.print()}>Print or save PDF</button>
 {sale&&issued&&!p&&<button onClick={()=>showCopy(copy===d.id?"":d.id)}>{copy===d.id?"Close buyer copy":"Preview buyer copy"}</button>}
 {p&&<button onClick={()=>open(d.id)}>View {d.number}</button>}
 {replaced&&<button onClick={()=>open(replaced.id)}>Replacement · {replaced.number}</button>}
 {d.replaces&&<button onClick={()=>open(d.replaces!)}>Original · {b.replacementOf}</button>}
 {source&&<button onClick={()=>open(source.id)}>From {source.number}</button>}
 {children.filter(child=>!child.body.milestone).map(child=><button key={child.id} onClick={()=>open(child.id)}>View {child.body.stage} {child.number}</button>)}</div>
 {copy===d.id&&sale&&issued&&!p&&<section className="panel no-print">
  <div className="bar"><h2>Buyer copy · A4</h2><button onClick={()=>{
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([buyerInvoice(d)],{type:"text/html;charset=utf-8"}));
    a.download="invoice-"+d.number.replace(/[^A-Za-z0-9-]/g,"")+".html";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }}>Download buyer copy</button></div>
  <p>Check payment instructions before sharing. Open the downloaded copy to print or save as PDF.</p>
  <iframe title="Buyer invoice preview" sandbox="" style={{width:"100%",height:"68vh",border:"1px solid #ddd",background:"white"}} srcDoc={buyerInvoice(d)}/>
 </section>}
 {milestones.length>0&&<MilestoneHistory invoices={milestones} open={open}/>}
 {d.kind==="order"&&<OrderPanel data={data} d={d} run={run} open={open}/>}
 {sale&&!p&&<section className="panel no-print">
   <div className="row"><h3>{d.state==="draft"?"Invoice draft":"Invoice history"}</h3>
    <span className="pill">{label}</span></div>
   {d.state==="draft"&&<><p>Revision {d.draft_revision} · This draft does not affect sales or the amount owed.</p>
     {edit&&activeBuyer&&<button className="primary" onClick={()=>{if(confirm("Issue "+d.number+" for "+fmt(d.total)+"?"))void run({action:"issueDraft",id:d.id,revision:d.draft_revision});}}>Issue invoice</button>}</>}
   {d.sent_at&&<p>Marked as sent · {new Date(d.sent_at).toLocaleString()}</p>}
   {d.viewed_at&&<p>Opened via private link · {new Date(d.viewed_at).toLocaleString()}</p>}
   {d.cancelled_reason&&<p>Cancelled · {d.cancelled_reason}</p>}
   {issued&&cash&&!d.disputed&&<details className="entry"><summary>Add a correction</summary>
    <p>Correct the order reference or delivery terms. This keeps the original intact. Use credit notes and refunds for changes to amounts.</p>
    <form onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget);
      if(confirm("Add this permanent correction to the customer copy?"))void run({action:"correctDetails",id:d.id,revision:changes.length+1,field:f.get("field"),value:f.get("value"),reason:f.get("reason")});
    }}>
     <label>Detail<select name="field"><option value="customerOrder">Customer order number</option><option value="deliveryTerms">Delivery terms</option></select></label>
     <Field label="Corrected value shown to customer" name="value" max={300} required/>
     <Field label="Internal reason" name="reason" max={300} required/>
     <button>Record correction</button>
    </form>
   </details>}
   {issued&&edit&&!d.sent_at&&!d.disputed&&action("markSent","Mark as sent")}
   {!d.disputed&&((issued&&cash)||(d.state==="draft"&&edit))&&!d.source&&!d.series&&!d.repeat_state&&!d.paid&&!d.credited&&d.delivery==="open"&&
     !payments.length&&!(data.credits??[]).some(c=>c.document===d.id)&&<button onClick={()=>{
       const reason=prompt("Reason for cancellation. This will end links and reminders.");
       if(reason?.trim())void run({action:"cancelInvoice",id:d.id,expectedState:d.state,revision:d.draft_revision,reason});
     }}>Cancel invoice</button>}
 </section>}
 <article data-typeface={b.typeface} data-spacing={b.spacing} data-layout={sale&&!p?b.layout:undefined} className={"panel sheet printable "+(sale&&!p&&b.layout?"Classic":b.template)} style={{"--ink":color} as CSSProperties}>
 <div className="mast row"><div>
 {b.logo&&data.logos?.[b.logo]&&<span role="img" aria-label="Business logo" className="brand-logo" style={{backgroundImage:"url(data:image/png;base64,"+data.logos[b.logo]+")"}}/>}{b.managementOnly&&<p>Trading name</p>}<h2>{b.brand}</h2>{b.managementOnly?<p>Personal legal name · {b.company}</p>:b.brand!==b.company&&<p>{b.company}</p>}<p>{b.registration} {b.issuer}</p></div>
 <div><b>{p?(p.reversed_at?"Reversed · ":"")+(sale?"Payment receipt":"Payment voucher"):pay&&d.payroll_cycle?"Test payslip":pay&&issued?"Payslip":names[d.kind]}</b>
 <p>{d.number} · {p?p.reference:label}</p></div></div>
 <div className="row entry"><div><strong>{b.contact}</strong><p>{b.address}</p><p>{b.email}</p></div><div>{p?new Date(p.created_at).toLocaleDateString("en-GB"):<><p>{sale&&d.state==="draft"?"Draft created":"Issued"} {d.issued}</p>{d.kind==="quote"?"Valid until":"Due"} {d.due}</>}</div></div>
 <p>{[b.reference,d.project,d.branch,b.category,b.period].filter(Boolean).join(" · ")}</p>
 {b.replacementOf&&<p className="entry">Replaces {b.replacementOf}</p>}
 {d.supplier_reference&&<p>Supplier invoice · {d.supplier_reference}</p>}
 {b.salesOrder&&<p>Sales order · {b.salesOrder}</p>}
 {b.customerOrder&&<p>Customer order · {b.customerOrder}</p>}
 {b.quotation&&!b.stage&&<p>Quotation · {b.quotation}</p>}
 {b.stage&&<p className="entry">{b.milestone?"Milestone "+b.milestone.position+" of "+b.milestone.count+" · "+b.milestone.label:b.stage==="deposit"?"Stage 1 of 2 · Deposit":"Stage 2 of 2 · Balance"} for {b.quotation}. Service amounts include the agreed line discounts.</p>}
 {p?<><p>Ref. R-{p.receipt_no} · Recorded by {p.issuer_role}</p>{row(p.method,p.amount)}{row("Balance immediately after payment",p.balance_after)}{p.reversed_at&&<p>Reversed {new Date(p.reversed_at).toLocaleDateString("en-GB")}</p>}<p>Recorded by the business for an external payment.</p></>:<>
 {b.lines.length>0&&<><table className="invoice-lines"><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>{b.lines.map(l=><tr key={l.item}><td><b>{l.name}</b>{l.description&&<p className="line-description">{l.description}</p>}{l.discount>0&&<p>Less {fmt(l.discount)}</p>}</td><td data-label="Quantity">{l.quantity} {l.unit}</td><td data-label="Rate"><span>{fmt(l.price)}</span></td><td data-label="Amount"><span>{fmt(l.quantity*l.price-l.discount)}</span></td></tr>)}</tbody></table>
 <div className="totals-start">{row("Subtotal",b.subtotal)}{b.discount>0&&row("Discount",-b.discount)}{b.taxRate>0&&row("Tax · "+b.taxRate/100+"%",b.tax)}{b.delivery>0&&row("Delivery",b.delivery)}{b.extra>0&&row("Other charges",b.extra)}</div></>}
 {b.allocations?.map(x=><div key={x.name}>{row(x.name,x.amount)}</div>)}
 {pay&&d.payroll_cycle&&<div className="entry"><strong>Simulation · No funds transferred</strong><p>Payment status · {data.operations?.plans.find(x=>x.document===d.id)?.state||"No payment"}</p>
   {Object.entries(b.claimAmounts||{}).map(([claim,n])=><p key={claim}>Reimbursement · {data.documents.find(x=>x.id===claim)?.number} · {fmt(n)}</p>)}
   {b.awards?.map(x=><p key={x.id}>Sales commission · {data.documents.find(d=>d.id===data.operations?.people?.awards.find(a=>a.id===x.id)?.invoice)?.number} · {fmt(x.amount)}</p>)}
   <p>Test reference · {data.operations?.plans.find(x=>x.document===d.id)?.id} · {b.period}</p></div>}
 {pay&&<>{row("Basic pay",b.base!)}{row("Allowances",b.allowances!)}{row("Bonus",b.bonus!)}{row("Commission",b.incentive!)}{!!b.overtime&&row("Overtime",b.overtime)}{row("Gross",b.gross!)}{row("Deductions",-b.deductions!)}{!!b.statutory&&row("Statutory amount",-b.statutory)}{!!b.reimbursement&&row("Approved reimbursement",b.reimbursement)}{!!b.employer&&row("Employer contribution (separate)",b.employer)}</>}
 <div className="invoice-total">{row(pay?"Net pay":"Total · "+d.currency,d.total)}
 {b.deposit>0&&row("Requested deposit",b.deposit)}
 {issued&&d.kind==="invoice"&&b.deposit>0&&row("Applied to deposit (included in paid)",Math.min(b.deposit,d.paid))}
 {issued&&<>{!!d.credited&&row("Credit notes",d.credited)}{row(d.refunded?"Paid after refunds":"Paid",d.paid)}{!!d.refunded&&<p>Refunds included in credits · {fmt(d.refunded)}</p>}{row("Outstanding",balance)}{b.deposit>d.paid&&balance>0&&row("Deposit remaining",Math.min(balance,b.deposit-d.paid))}</>}
 </div>
 {changes.map(x=><div key={x.revision} className="entry"><b>Correction {x.revision} · {x.field==="customerOrder"?"Customer order":"Delivery terms"}</b><p>{x.value}</p><small>{new Date(x.created_at).toLocaleDateString("en-GB")}</small></div>)}
 {b.deliveryTerms&&<p className="entry whitespace-pre-wrap"><b>Delivery terms</b><br/>{b.deliveryTerms}</p>}
 {b.location&&<p>Delivery location · {b.location}</p>}
 {b.paymentTerms&&<p className="entry whitespace-pre-wrap"><b>Payment terms</b><br/>{b.paymentTerms}</p>}
 {b.notes&&<p className="entry whitespace-pre-wrap">{b.notes}</p>}{b.lines.length>0&&<p className="whitespace-pre-wrap">{b.terms}</p>}</>}
 <div className="document-footer">{b.signer&&<p><b>Authorised by {b.signer}</b></p>}{b.footer&&<p>{b.footer}</p>}<p className="muted">Prepared with Ravion Business</p></div>
 </article>
 {!p&&po&&<Procurement data={data} run={run} d={d}/>}
 {!p&&d.kind==="expense"&&<Expense data={data} run={run} d={d}/>}
 {!p&&(d.kind==="bill"||pay)&&<TestPlan data={data} run={run} d={d}/>}
 {d.kind==="expense"&&d.order_id&&<p className="panel no-print">Sales order · {b.salesOrder} · {d.project||"No project"}</p>}
 {data.lab&&edit&&d.shared&&activeBuyer&&!d.disputed&&(sale&&issued&&d.request_expires_at&&Date.parse(d.request_expires_at)>clock||d.kind==="quote"&&d.state==="sent"&&d.due>=today())&&
   (!p||cash&&!p.reversed_at)&&<section className="panel no-print">
   <h3>Test delivery</h3>
   <p className="muted">Preview a message for the current customer. Nothing leaves this workspace.</p>
   <label>Delivery channel<select value={channel} onChange={e=>setChannel(e.target.value)}><option value="email">Email</option><option value="whatsapp">WhatsApp</option></select></label>
   <blockquote className="entry">{b.brand} · {p?"Receipt R-"+p.receipt_no+" for ":""}{d.number} · {fmt(p?.amount??d.total)}<br/>
    {p?"View your receipt":sale?"Check your balance":"Review this quotation"} using your private link.</blockquote>
   <button onClick={()=>void run({action:"testDispatch",id:d.id,channel,payment:p?.id})}>Simulate delivery</button>
   {data.dispatches?.filter(x=>x.document===d.id&&(x.payment??null)===(p?.id??null)).map((x,i)=><p key={i} className="entry">{x.channel==="email"?"Email":"WhatsApp"} · Simulated · {new Date(x.created_at).toLocaleString()}</p>)}
 </section>}
 {p&&refunds.some(r=>r.payment===p.id)&&<p className="alert">This receipt has a later refund. Open the invoice for the refund record.</p>}
 {p?<>{p.reversed_at?<p>{p.reason}</p>:cash&&!d.body.cardTransaction&&!refunds.some(r=>r.payment===p.id)&&<ReverseEntry key={p.id} title="Reverse payment record"
   record={d.number+" · R-"+p.receipt_no} amount={fmt(p.amount)} submit={reason=>void run({action:"reverse",id:p.id,reason})}/>}</>:<>
 {d.kind==="quote"&&<details className="panel no-print" id="revisions">
   <summary>Quotation history</summary>
   <p className="muted">Earlier versions are kept for reference. Review the status before sharing a quotation.</p>
   {quoteHistory(d,data.documents).map(v=><div className="entry row" key={v.id}>
     <div><b>{v.number}</b><p>{v.issued} · {status(v).replaceAll("_"," ")} · {fmt(v.total)}</p></div>
     {v.id===d.id?<span className="pill">Viewing</span>:<button onClick={()=>open(v.id)}>Open {v.number}</button>}
   </div>)}
 </details>}
 {(d.kind==="quote"||d.kind==="invoice")&&editor(data.role)&&<QuoteFiles d={d} editable={edit} run={run} files={(data.quoteFiles??[]).filter(f=>f.document===d.id)}/>}
 {sale&&issued&&<Collections d={d} data={data} cash={cash} run={run}/>}
 {sale&&issued&&<CreditNotes refunds={refunds} invoice={d} notes={data.credits??[]} canIssue={cash&&!d.disputed} run={run}/>}
 {sale&&issued&&<Refunds d={d} payments={payments} refunds={refunds} cash={cash&&!d.disputed} run={run}/>}
 {sale&&issued&&b.commission>0&&<p className="panel">Internal commission · {b.agent} · {fmt(earned.earned)} earned of {fmt(earned.potential)}</p>}
 <div className="bar">
 {review&&d.state==="pending"&&d.kind!=="expense"&&!d.payroll_cycle&&<>{action("approve","Approve")}{action("reject","Reject")}</>}
 {d.viewed_at&&<span className="pill">{d.answered_at?"Response via link":"Viewed via link"} · {new Date(d.answered_at||d.viewed_at).toLocaleString()}</span>}
 {edit&&d.kind==="quote"&&<>
 {d.state==="draft"&&d.due>=today()&&action("send","Mark as sent")}
 {status(d)==="sent"&&<>{action("share",d.shared?"Replace private link":"Create private link")}{d.shared&&action("revoke","Revoke link")}{action("accept","Record acceptance")}{action("decline","Record decline")}</>}
 {["draft","sent","accepted"].includes(d.state)&&action("cancel","Cancel quotation")}</>}
 {edit&&po&&!d.order_id&&!b.matched&&d.state==="approved"&&d.delivery==="open"&&action("receive","Confirm goods received")}
 {(sale||po)&&<span className="pill">{d.delivery}</span>}
 {sale&&issued&&<>

 {cash&&source?.kind!=="order"&&!d.disputed&&!d.paid&&!d.credited&&d.delivery==="open"&&action("void","Void invoice")}
 {edit&&!d.disputed&&["open","reserved"].includes(d.delivery)&&<>
 {d.delivery==="open"&&b.lines.some(l=>data.items.some(i=>i.id===l.item&&i.kind==="stock"))?action("reserve","Reserve stock"):<>{d.delivery==="reserved"&&action("release","Release stock")}{source?.kind!=="order"&&action("deliver","Confirm delivery")}</>}</>}</>}
 </div>
 {sale&&issued&&!p&&<section className="entry">
   <h3>Customer follow-up</h3>
   {tasks.map(x=><div className="entry row" key={x.id}><span>{x.day} · {x.subject}</span>
    {x.completed_at?<b>Complete</b>:editor(data.role)&&<button onClick={()=>void run({action:"completeFollowUp",id:d.id,task:x.id})}>Mark complete</button>}</div>)}
   {editor(data.role)&&balance>0&&!d.disputed&&<form onSubmit={ev=>{ev.preventDefault();const f=new FormData(ev.currentTarget);
      void run({action:"followUp",id:d.id,day:f.get("day"),subject:f.get("subject")});}}>
     <p>Schedule an internal reminder for {d.number}. No message will be sent to your customer.</p>
     <div className="fields"><label>Next contact<input type="date" name="day" min={today()} required/></label>
     <Field name="subject" label="What to discuss" max={160} required/></div>
     <button>Schedule follow-up</button></form>}
   {!balance&&!tasks.length&&<p>Invoice settled.</p>}
 </section>}
 {closure?<section className="entry"><h3>Remaining dispatch cancelled</h3><p>{dispatched} sent · {Object.values(closure.units).reduce((n,x)=>n+x,0)} cancelled · {closure.reason}</p>
  <p>The original invoice is unchanged. Review any credit due separately.</p></section>:sale&&issued&&d.delivery==="partial"&&cashier(data.role)&&!d.disputed&&
   <details className="entry"><summary>Cancel remaining dispatch</summary><p>{dispatched} units already sent. Only undelivered reservations will be released. The invoice amount and any receipts stay unchanged.</p>
    <form onSubmit={ev=>{ev.preventDefault();const f=new FormData(ev.currentTarget);if(confirm("Release the undelivered units?"))void run({action:"cancelRemainder",id:d.id,expected:dispatched,reason:f.get("reason")});}}>
    <Field label="Cancellation reason" name="reason" required/><button>Release remaining units</button></form></details>}
 {((sale&&issued&&!d.series&&!b.stage)||(po&&d.state==="approved"&&!d.closed_at))&&<FulfilmentPanel data={data} d={d} run={run} open={open}/>}
 {accepted&&activeBuyer&&<form className="panel no-print" onSubmit={e=>{
    e.preventDefault();if(confirm("Convert this quotation to one internal sales order? No amount will be invoiced yet."))void run({action:"createOrder",id:d.id,due:new FormData(e.currentTarget).get("due")});
  }}>
   <h3>Create a sales order</h3><p className="muted">Plan procurement and delivery before billing. The order preserves the accepted price.</p>
   <div className="bar mt-3"><Field label="Expected delivery" name="due" type="date" value={today()} required/><button className="primary">Convert to order</button></div>
 </form>}
 {accepted&&!activeBuyer&&<p className="alert">This customer has been archived. Review the customer record before billing.</p>}
 {canStage&&<section className="billing-choice no-print">
   <h3>How would you like to invoice?</h3>
   <div role="group" aria-label="Billing method" className="bar">
     {["Single invoice",...(b.deposit?["Deposit & balance"]:[]),"Milestones"].map(method=>
       <button key={method} aria-pressed={billing===method} onClick={()=>selectBilling(method)}>{method}</button>)}
   </div>
 </section>}
 {edit&&!children.some(x=>x.kind!=="bill"||x.state!=="rejected")&&(accepted&&activeBuyer&&billing==="Single invoice"||po&&!d.order_id&&!b.matched&&d.state==="approved")&&<form className="bar panel" onSubmit={e=>{e.preventDefault();if(!po&&!confirm("Issue one invoice for "+fmt(d.total)+"? This converts the quotation once."))return;void run({action:po?"bill":"convert",id:d.id,due:new FormData(e.currentTarget).get("due")});}}><Field label="Due date" type="date" name="due" value={today()} required/><button className="primary">{po?"Create supplier bill":"Convert to invoice"}</button></form>}
 {canStage&&billing==="Deposit & balance"&&<form className="panel" onSubmit={e=>{
     e.preventDefault();const form=new FormData(e.currentTarget);
     if(confirm("Issue both invoices now? This converts the quotation once. No funds will move."))
       void run({action:"splitQuote",id:d.id,due:form.get("due"),finalDue:form.get("finalDue")});
   }}>
   <h3>Issue two invoices</h3>
   <p>Use the agreed deposit and remaining balance. Each invoice has its own due date and receipts.</p>
   <div className="fields"><Field label={"Deposit · "+fmt(b.deposit)} name="due" type="date" value={today()} required/>
     <Field label={"Balance · "+fmt(d.total-b.deposit)} name="finalDue" type="date" required/></div>
   <button>Issue deposit and balance invoices</button>
 </form>}
 {canStage&&<div hidden={billing!=="Milestones"}><Milestones quote={d} run={run}/></div>}
 {sale&&issued&&edit&&<>
 {source?.kind!=="order"&&!d.series&&!b.stage&&b.lines.every(l=>data.items.some(i=>i.id===l.item&&i.kind==="service"))&&<div className="panel">
 <h3>Recurring service invoices</h3>
 {failures.length>0&&<details className="entry" open={retry}>
   <summary>Billing issues · {failures.length}</summary>
   {failures.map(f=>{
     const recovered=cycles.find(x=>x.cycle===f.cycle);
     return <div className="entry" key={f.cycle+f.reason}>
       <strong>Cycle {f.cycle}</strong> · {new Date(f.created_at).toLocaleString("en-GB")}
       <p>{generationReasons[f.reason]}</p>
       {recovered?<button onClick={()=>open(recovered.id)}>Resolved · {recovered.number}</button>:
         <p className="muted">{d.repeat_state==="cancelled"?"Schedule cancelled.":"No invoice issued for this cycle."}</p>}
     </div>;
   })}
 </details>}
 <p>{d.auto_due_days!=null?"Automatic test issuance · Due "+d.auto_due_days+" days after generation.":data.lab&&cash&&!d.repeat_state?"Choose manual or automatic issuance in this test workspace.":"Generate each invoice here when due."} No automatic debit or email.</p>
 {!d.repeat_state&&!d.disputed&&<form onSubmit={e=>{
   e.preventDefault();
   const form=new FormData(e.currentTarget);
   void run({action:"schedule",id:d.id,first:form.get("first"),end:form.get("end"),frequency,automatic:form.has("automatic"),dueDays:Number(form.get("dueDays")),
     ...(frequency==="custom"?{days:Number(form.get("days"))}:{})});
 }}>
   <div className="fields">
     <label>Frequency<select value={frequency} onChange={e=>choose(e.target.value)}>
       <option value="weekly">Weekly</option><option value="monthly">Monthly</option>
       <option value="quarterly">Quarterly</option><option value="yearly">Yearly</option>
       <option value="custom">Custom days</option>
     </select></label>
     {frequency==="custom"&&<label>Every (days)<input name="days" type="number" min="1" max="365" required/></label>}
     <Field label="First repeat" name="first" type="date" required/>
     <Field label="End date (optional)" name="end" type="date"/>
   </div>
   {data.lab&&cash&&<div className="entry"><label><input name="automatic" type="checkbox"/>Automatically issue on the next test run</label>
    <label>Days until payment is due<input type="number" min="0" max="365" name="dueDays" defaultValue="14"/></label></div>}
   <button>Save schedule</button>
 </form>}
 {d.repeat_state&&<div className="bar">
   <span className="pill">{d.repeat_state}</span>
   <span>{d.repeat_frequency==="custom"?"Every "+d.repeat_days+" days":d.repeat_frequency??"monthly"}
     {d.repeat_start&&" · From "+d.repeat_start}{d.repeat_end&&" · Through "+d.repeat_end}</span>
   {["active","paused"].includes(d.repeat_state)&&<>Next cycle {d.next_issue}
     {d.repeat_state==="active"?action("pause","Pause"):!d.disputed&&action("resume","Resume")}
     {action("stop","Cancel schedule")}</>}
 </div>}
 {!d.disputed&&d.repeat_state==="active"&&d.next_issue&&d.next_issue<=today()&&<form className="bar" onSubmit={e=>{
   e.preventDefault();void run({action:"generate",id:d.id,cycle:d.next_issue,due:new FormData(e.currentTarget).get("due")});
 }}><Field label="Next invoice due date" name="due" type="date" required/><button>{retry?"Retry this cycle":"Generate invoice"}</button></form>}
 {cycles.length>0&&<><h3>Generation history</h3>{cycles.map(x=>
   <div key={x.id} className="row entry"><button onClick={()=>open(x.id)}>{x.number}</button>
     <span>Cycle {x.cycle} · Issued {x.issued}</span><span>{status(x)}</span></div>)}</>}
 </div>}</>}
 {cash&&issued&&!d.disputed&&balance>0&&<ExternalPayment key={d.id+":"+balance} d={d} sale={sale} balance={balance} run={run}/>}
 {payments.length>0&&<h3 id="document-payments" className="scroll-mt-24">Payment history</h3>}
 {payments.map(x=><div className="row entry" key={x.id}><div><strong>R-{x.receipt_no} · {fmt(x.amount)}</strong> {x.reversed_at?"· reversed":""}
  <p>{new Date(x.created_at).toLocaleDateString("en-GB")} · {x.method} · {x.reference}</p>
  <p className="muted">Balance after entry {fmt(x.balance_after)} · Recorded by {x.issuer_role}</p></div><button onClick={()=>open(x.id)}>View record</button></div>)}</>}
 </>;
}

type CaseNote={subject:string;message:string;reference:string};
function InvoiceCase({invoice,run,writable}:{invoice:Doc;run:Run;writable:boolean}){
 const [draft,setDraft]=useState<CaseNote>();
 const [history,setHistory]=useState<(CaseNote&{created:string;event:string})[]>();
 const [error,warn]=useState(false),[busy,lock]=useState(false);
 async function read(){
  lock(true);warn(false);
  try{
   const result=await businessFetch("/api/business/books",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action:"disputeHistory",id:invoice.id}),signal:AbortSignal.timeout(10000)});
   if(!result.ok)throw Error();
   setHistory((await result.json()).entries);
  }catch{warn(true);}finally{lock(false);}
 }
 return <details className="panel no-print mb-4" open={invoice.disputed} onToggle={e=>{
  if(!e.currentTarget.open){setHistory(undefined);setDraft(undefined);}
 }}>
  <summary className="font-semibold">{invoice.disputed?"Invoice dispute":"Flag dispute or review history"}</summary>
  <p className="my-3">{invoice.disputed?"Payment requests and reminders are paused during review.":"Opening a dispute pauses payment requests and reminders."}</p>
  {writable&&<form className="grid gap-3" onChange={()=>setDraft(undefined)} onSubmit={e=>{
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    const note={subject:String(form.get("subject")).trim(),message:String(form.get("message")).trim(),reference:String(form.get("reference")).trim()};
    if(!draft||JSON.stringify(draft)!==JSON.stringify(note)){setDraft(note);return;}
    lock(true);
    void run({action:invoice.disputed?"resolve":"dispute",id:invoice.id,note}).finally(()=>lock(false));
  }}>
   <label>Subject<input name="subject" required maxLength={100} pattern=".*\S.*"/></label>
   <label>{invoice.disputed?"Resolution":"Message"}<textarea className="w-full border rounded-xl p-3" name="message" required maxLength={1200}/></label>
   <label>Evidence reference (optional)<input name="reference" maxLength={100} placeholder="Delivery note number"/></label>
   {draft&&<section className="rounded-xl bg-indigo/5 p-3 break-words" aria-live="polite">
    <strong>{invoice.number} · {draft.subject}</strong><p>{draft.message}</p><p>{draft.reference}</p>
    <small>Private to authorised finance staff. No funds will move.</small>
   </section>}
   <button className="primary" disabled={busy}>{!draft?"Preview case":invoice.disputed?"Confirm resolution":"Open dispute"}</button>
  </form>}
  <button className="my-3" disabled={busy} onClick={()=>history?setHistory(undefined):void read()}>{history?"Hide details":"Review invoice dispute details"}</button>
  {error&&<p role="alert">Unable to retrieve this history. Check access and try again.</p>}
  {history&&!history.length&&<p>No saved notes for this invoice.</p>}
  {history?.map((h,i)=><article className="entry break-words" key={i}><strong>{h.event==="resolve"?"Resolved":"Opened"} · {h.subject}</strong>
    <p>{h.message}</p><p>{h.reference}</p><small>{new Date(h.created).toLocaleString()}</small></article>)}
 </details>;
}

function ExternalPayment({d,sale,balance,run}:{d:Doc;sale:boolean;balance:number;run:Run}){
 const [payment,review]=useState<{amount:number;reference:string;method:string}>();
 const [error,warn]=useState("");
 const format=(n:number)=>money(n,d.currency);
 return <form id="external-payment" tabIndex={-1} className="panel" onSubmit={e=>{
   e.preventDefault();
   if(payment)return;
   const fields=new FormData(e.currentTarget);
   const amount=minor(String(fields.get("amount"))),reference=String(fields.get("reference")??"").trim();
   if(amount<=0||amount>balance)return warn("Enter a positive payment up to "+format(balance)+".");
   if(!reference)return warn("Enter the payment reference.");
   warn("");review({amount,reference,method:String(fields.get("method"))});
 }}>
   <h3>{payment?"Review external payment":"Record external payment"}</h3>
   <p>Only enter payments already {sale?"received":"made"} elsewhere. No money will move.</p>
   <fieldset hidden={!!payment} disabled={!!payment}>
     <div className="fields">
       <Field label={"Amount · "+d.currency} name="amount" type="money" required/>
       <Select label="Method" name="method" values={["Bank transfer","Cash","Card","Virtual account","Payment link","Other"]}/>
       <Field label="Payment reference" name="reference" max={100} required/>
     </div>
     {error&&<p role="alert">{error}</p>}
     <button className="primary" type="submit">Review payment</button>
   </fieldset>
   {payment&&<div className="rv-confirm-panel">
     <div role="status">
       <strong>{d.number} · {d.body.contact}</strong>
       <p className="break-all">{payment.method} · {payment.reference}</p>
       <p>Current balance {format(balance)}</p>
       <p>Payment {format(payment.amount)}</p>
       <strong>Remaining balance {format(balance-payment.amount)}</strong>
     </div>
     <div className="bar">
       <button type="button" onClick={()=>review(undefined)}>Edit payment</button>
       <button className="primary" type="button" onClick={()=>void run({action:"payment",id:d.id,...payment})}>Record payment</button>
     </div>
   </div>}
 </form>;
}
