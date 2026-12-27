import type {CSSProperties} from "react";
import {type Desk,type Doc,type Payment,editor,cashier,reviewer,status,today} from "@/lib/books/model";
import {commission,minor,money} from "@/lib/books/math";
import {Field,Select,names,type Run} from "./Compose";

export default function Document({data,d,p,run,open}:{data:Desk;d:Doc;p?:Payment;run:Run;open:(id:string)=>void}){
 const b=d.body, sale=d.kind==="invoice",po=d.kind==="purchase",pay=d.kind==="payroll",issued=d.state==="issued";
 const fmt=(v:number)=>money(v,d.currency),balance=d.total-d.paid;
 const enabled=data.plan==="standard",edit=enabled&&editor(data.role),cash=enabled&&cashier(data.role),review=enabled&&reviewer(data.role);
 const payments=data.payments.filter(x=>x.document===d.id);
 const source=data.documents.find(x=>x.id===(d.source||d.series)),child=data.documents.find(x=>x.source===d.id);
 const earned=commission(b.net,b.commission,d.paid,d.total);
 const action=(name:string,label:string)=><button onClick={()=>{if(confirm(label+" · "+d.number+"?"))void run({action:name,id:d.id});}}>{label}</button>;
 const color=b.accent==="Emerald"?"#02634c":b.accent==="Navy"?"#122445":"#4333bb";
 const row=(title:string,value:number)=><div className="row entry"><span>{title}</span><strong>{fmt(value)}</strong></div>;
 return <>
 <div className="bar"><button onClick={()=>window.print()}>Print or save PDF</button>
 {p&&<button onClick={()=>open(d.id)}>View {d.number}</button>}
 {source&&<button onClick={()=>open(source.id)}>From {source.number}</button>}
 {child&&<button onClick={()=>open(child.id)}>View {child.number}</button>}</div>
 <article className={"panel sheet printable "+b.template} style={{"--ink":color} as CSSProperties}>
 <div className="mast row"><div><h2>{b.brand}</h2>{b.brand!==b.company&&<p>{b.company}</p>}<p>{b.registration} {b.issuer}</p></div>
 <div><b>{p?(p.reversed_at?"Reversed · ":"")+(sale?"Payment receipt":"Payment voucher"):pay&&issued?"Payslip":names[d.kind]}</b>
 <p>{d.number} · {p?p.reference:status(d)}</p></div></div>
 <div className="row entry"><div><strong>{b.contact}</strong><p>{b.address}</p><p>{b.email}</p></div><div>{p?new Date(p.created_at).toLocaleDateString("en-GB"):<><p>Issued {d.issued}</p>{d.kind==="quote"?"Valid until":"Due"} {d.due}</>}</div></div>
 <p>{[b.reference,d.project,d.branch,b.category,b.period].filter(Boolean).join(" · ")}</p>
 {p?<><p>Ref. R-{p.receipt_no} · Recorded by {p.issuer_role}</p>{row(p.method,p.amount)}{row("Balance immediately after payment",p.balance_after)}{p.reversed_at&&<p>Reversed {new Date(p.reversed_at).toLocaleDateString("en-GB")}</p>}<p>Recorded by the business for an external payment.</p></>:<>
 {b.lines.length>0&&<><table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>{b.lines.map(l=><tr key={l.item}><td>{l.name}{l.discount>0&&<p>Less {fmt(l.discount)}</p>}</td><td>{l.quantity} {l.unit}</td><td>{fmt(l.price)}</td><td>{fmt(l.quantity*l.price-l.discount)}</td></tr>)}</tbody></table>
 {row("Subtotal",b.subtotal)}{b.discount>0&&row("Discount",-b.discount)}{b.taxRate>0&&row("Tax · "+b.taxRate/100+"%",b.tax)}{b.delivery>0&&row("Delivery",b.delivery)}{b.extra>0&&row("Other charges",b.extra)}</>}
 {pay&&<>{row("Basic pay",b.base!)}{row("Allowances",b.allowances!)}{row("Bonus",b.bonus!)}{row("Commission",b.incentive!)}{row("Gross",b.gross!)}{row("Deductions",-b.deductions!)}</>}
 {row(pay?"Net pay":"Total · "+d.currency,d.total)}
 {b.deposit>0&&row("Requested deposit",b.deposit)}
 {issued&&<>{row("Paid",d.paid)}{row("Outstanding",balance)}{b.deposit>d.paid&&row("Deposit remaining",b.deposit-d.paid)}</>}
 <p className="entry">{b.notes}</p>{b.lines.length>0&&<p className="whitespace-pre-wrap">{b.terms}</p>}</>}
 <p className="muted mt-5">Prepared with Ravion Business</p>
 </article>
 {p?<>{p.reversed_at?<p>{p.reason}</p>:cash&&<button onClick={()=>{const reason=prompt("Reason for reversing this record");if(reason?.trim())void run({action:"reverse",id:p.id,reason});}}>Reverse payment record</button>}</>:<>
 {sale&&issued&&b.commission>0&&<p className="panel">Internal commission · {b.agent} · {fmt(earned.earned)} earned of {fmt(earned.potential)}</p>}
 <div className="bar">
 {review&&d.state==="pending"&&<>{action("approve","Approve")}{action("reject","Reject")}</>}
 {d.viewed_at&&<span className="pill">{d.answered_at?"Response via link":"Viewed via link"} · {new Date(d.answered_at||d.viewed_at).toLocaleString()}</span>}
 {edit&&d.kind==="quote"&&<>
 {d.state==="draft"&&d.due>=today()&&action("send","Mark as sent")}
 {status(d)==="sent"&&<>{action("share",d.shared?"Replace private link":"Create private link")}{d.shared&&action("revoke","Revoke link")}{action("accept","Record acceptance")}{action("decline","Record decline")}</>}
 {["draft","sent","accepted"].includes(d.state)&&action("cancel","Cancel quotation")}</>}
 {edit&&po&&d.state==="approved"&&d.delivery==="open"&&action("receive","Confirm goods received")}
 {(sale||po)&&<span className="pill">{d.delivery}</span>}
 {sale&&issued&&<>
 {cash&&action(d.disputed?"resolve":"dispute",d.disputed?"Resolve dispute":"Flag dispute")}
 {cash&&!d.disputed&&!d.paid&&d.delivery==="open"&&action("void","Void invoice")}
 {edit&&!d.disputed&&d.delivery!=="delivered"&&<>
 {d.delivery==="open"&&b.lines.some(l=>data.items.some(i=>i.id===l.item&&i.kind==="stock"))?action("reserve","Reserve stock"):<>{d.delivery==="reserved"&&action("release","Release stock")}{action("deliver","Confirm delivery")}</>}</>}</>}
 </div>
 {edit&&!child&&(d.state==="accepted"||po&&d.state==="approved")&&<form className="bar panel" onSubmit={e=>{e.preventDefault();void run({action:po?"bill":"convert",id:d.id,due:new FormData(e.currentTarget).get("due")});}}><Field label="Due date" type="date" name="due" value={today()} required/><button className="primary">{po?"Create supplier bill":"Convert to invoice"}</button></form>}
 {sale&&issued&&!d.disputed&&edit&&<>
 {balance>0&&b.email&&<a className="button" href={"mailto:"+encodeURIComponent(b.email)+"?subject="+encodeURIComponent("Invoice "+d.number)+"&body="+encodeURIComponent("Hello "+b.contact+",\n\nThe outstanding balance for "+d.number+" is "+fmt(balance)+", due "+d.due+".\n"+b.terms+"\n\nThank you,\n"+b.brand)}>Draft payment reminder</a>}
 {!d.series&&b.lines.every(l=>data.items.some(i=>i.id===l.item&&i.kind==="service"))&&<div className="panel">
 <h3>Monthly service invoices</h3>
 <p>Generate each cycle here when due. Check the original terms and customer details before reusing them.</p>
 {!d.repeat_state?<form className="bar" onSubmit={e=>{e.preventDefault();void run({action:"schedule",id:d.id,first:new FormData(e.currentTarget).get("first")});}}><Field label="First repeat" name="first" type="date" required/><button>Schedule monthly</button></form>:<div className="bar">
 {d.repeat_state}{d.repeat_state!=="cancelled"&&<> · Next cycle {d.next_issue}
 {d.repeat_state==="active"?action("pause","Pause"):action("resume","Resume")}{action("stop","Cancel schedule")}</>}</div>}
 {d.repeat_state==="active"&&d.next_issue&&d.next_issue<=today()&&<form className="bar" onSubmit={e=>{e.preventDefault();void run({action:"generate",id:d.id,cycle:d.next_issue,due:new FormData(e.currentTarget).get("due")});}}><Field label="Next invoice due date" name="due" type="date" required/><button>Generate invoice</button></form>}
 </div>}</>}
 {cash&&issued&&!d.disputed&&balance>0&&<form className="panel" onSubmit={e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));if(confirm("Record this external payment? No funds will move."))void run({action:"payment",id:d.id,...v,amount:minor(String(v.amount))});}}>
 <h3>Record external payment</h3><p>Only enter payments already {sale?"received":"made"} elsewhere.</p>
 <div className="fields"><Field label={"Amount · "+d.currency} name="amount" type="money" required/><Select label="Method" name="method" values={["Bank transfer","Cash","Card","Virtual account","Payment link","Other"]}/><Field label="Payment reference" name="reference" max={100} required/></div><button className="primary">Record payment</button></form>}
 {payments.map(x=><div className="row entry" key={x.id}>{x.reference} · {fmt(x.amount)} {x.reversed_at?"· reversed":""}<button onClick={()=>open(x.id)}>View record</button></div>)}</>}
 </>;
}
