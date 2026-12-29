import {useState,type FormEvent} from "react";
import {permits} from "@/lib/books/routing";
import {businessFetch} from "@/lib/business/scopedFetch";
import {cashier,editor,reviewer,status,today,type Doc,type Desk,type Item,type Contact} from "@/lib/books/model";
import {projectSummary,budgetSummary,supplierSummary,mainStock} from "@/lib/books/workflows";
import {currencies,money,minor} from "@/lib/books/math";
import {outstanding} from "@/lib/books/balances";
import {Field,Select,type Run} from "./Compose";

type Base={data:Desk;run:Run};
type Page=Base&{open:(id:string)=>void;currency:string};
export const formValues=(e:FormEvent<HTMLFormElement>)=>{
 e.preventDefault();return Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;
};
export function Facts({rows}:{rows:[string,string|number][]}){
 return <div className="facts">{rows.map(([name,value])=><div key={name}><small>{name}</small><strong>{value}</strong></div>)}</div>;
}
export function Files({data,run,id,kind,locked=false}:Base&{id:string;kind:string;locked?:boolean}){
 const [error,warn]=useState(""),[busy,lock]=useState(false);
 const files=data.operations?.evidence.filter(f=>f.entity===id&&f.kind===kind)??[];
 async function request(file:File|string){
   lock(true);warn("");
   try{
    if(typeof file!=="string"){
      if(!file.size||file.size>2097152)throw Error("Choose a file up to 2 MB.");
      const value=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(Error("File unavailable."));reader.readAsDataURL(file);
      });
      await run({action:"addEvidence",kind,id,expected:files.length,value});return;
    }
    const res=await businessFetch("/api/business/books",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"readEvidence",id,kind,file})});
    const result=await res.json();if(!res.ok)throw Error(result.error||"File unavailable.");
    const bytes=Uint8Array.from(atob(result.content),c=>c.charCodeAt(0));
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([bytes],{type:"application/octet-stream"}));
    a.download=kind+"-"+file.slice(0,8)+(result.mime==="image/png"?".png":result.mime==="image/jpeg"?".jpg":".pdf");
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   }catch(err){warn(err instanceof Error?err.message:"File unavailable.");}finally{lock(false);}
 }
 if(!data.operations||!editor(data.role)&&!reviewer(data.role))return null;
 return <details className="entry no-print"><summary>{kind==="item"?"Product images":kind==="expense"?"Private receipts":"Private documents"} · {files.length}</summary>
   {!locked&&data.plan==="standard"&&editor(data.role)&&<label>{kind==="item"?"PNG or JPEG":"PDF, PNG or JPEG"} · up to 2 MB
    <input type="file" disabled={busy} accept={kind==="item"?".png,.jpg,.jpeg":".pdf,.png,.jpg,.jpeg"} onChange={e=>{
      const f=e.target.files?.[0];e.target.value="";if(f)void request(f);
    }}/></label>}
   {files.map(f=><button key={f.id} disabled={busy} onClick={()=>void request(f.id)}>Download {f.mime.split("/")[1]} · {Math.ceil(f.bytes/1024)} KB · {f.created_at.slice(0,10)}</button>)}
   {busy&&<p role="status">Working…</p>}{error&&<p role="alert">{error}</p>}
 </details>;
}

export function Inventory({data,run,item:i}:Base&{item:Item}){
 const [action,select]=useState("count");
 const locations=Object.entries(i.locations??{});
 const centre=mainStock(i);
 const events=data.operations?.checks.filter(c=>c.item===i.id)??[];
 return <section className="ops inventory-ops">
   {!!i.details?.alternatives?.length&&<p>Alternative suppliers · {i.details.alternatives.map(id=>data.contacts.find(c=>c.id===id)?.name).join(", ")}</p>}
   <Files data={data} run={run} id={i.id} kind="item" locked={i.archived}/>
   {i.kind==="stock"&&<>
    <p className="eyebrow">Stock by location</p>
    <Facts rows={[["Main · available",centre-i.reserved],["Reserved",i.reserved],["All locations",i.quantity],["Stock value",money(i.valuation,i.currency)]]}/>
    {locations.map(([name,n])=><div key={name} className="row entry"><span>{name}</span><b>{n} {i.unit}</b></div>)}
    <p className="muted">Reservations and deliveries use Main. Transfer stock back before selling it. Shortage tracking is {i.backorders?"on":"off"}.</p>
    {cashier(data.role)&&data.plan==="standard"&&!i.archived&&<form className="entry" onSubmit={e=>{
      const f=formValues(e);
      if(confirm("Post this stock entry? It will stay in the movement history."))void run({...f,action:"stockCheck",id:i.id,version:i.stock_version,
        quantity:Number(f.quantity||0),unitCost:minor(f.unitCost||""),enabled:f.enabled==="on",decrease:f.decrease==="on"});
    }}>
      <div className="fields">
       <label>Movement<select name="kind" value={action} onChange={e=>select(e.target.value)}>
         {Object.entries({count:"Physical count",opening:"Opening stock",transfer:"Transfer",damage:"Damaged stock",adjustment:"Adjustment",policy:"Shortage policy",...(i.backorders?{shortage:"Record shortage"}:{})}).map(([v,k])=><option key={v} value={v}>{k}</option>)}</select></label>
       {action!=="policy"?<><label>From location<select name="origin"><option>MAIN</option>{locations.map(([name])=><option key={name}>{name}</option>)}</select></label>
       {action==="transfer"&&<Field name="destination" label="Destination branch or warehouse" max={70} required/>}
       <Field name="quantity" label={action==="count"?"Counted units":"Units"} type="number" required/>
       {["opening","adjustment","count"].includes(action)&&<Field name="unitCost" label="Unit cost for added stock" value={((i.details?.cost??0)/100).toFixed(2)} type="money" required/>}
       {action==="adjustment"&&<label><input type="checkbox" name="decrease"/>Remove units</label>}</>:
       <label><input type="checkbox" name="enabled" defaultChecked={i.backorders}/>Record unmet demand while keeping physical stock at zero or above</label>}
       <Field name="reference" label="Unique reference" max={100} required/><Field name="reason" label="Reason" required/>
      </div><button className="primary">Post stock entry</button>
    </form>}
    <h3>Count and transfer history</h3>
    {!events.length&&<p className="muted">No stock checks recorded.</p>}
    {events.map(x=><div className="row entry" key={x.reference}><div><b>{x.kind} · {x.reference}</b><p>{x.origin}{x.destination?" → "+x.destination:""} · {x.quantity} {i.unit}</p>
      <small>{x.created_at.slice(0,10)} · {x.reason}</small></div><strong>{x.remaining} on hand</strong></div>)}
   </>}
 </section>;
}
export function Supplier({data,run,contact,currency,open}:Page&{contact:Contact}){
 const report=supplierSummary(data,contact.id,currency);
 const purchases=data.documents.filter(d=>d.kind==="purchase"&&d.contact===contact.id&&d.currency===currency);
 const bills=data.documents.filter(d=>d.kind==="bill"&&d.contact===contact.id&&d.currency===currency);
 const fmt=(n:number)=>money(n,currency);
 const items=data.items.filter(i=>i.details?.supplier===contact.id||i.details?.alternatives?.includes(contact.id));
 return <section className="ops supplier-ops"><p className="eyebrow">Supplier account · {currency}</p>
  <Facts rows={[["Purchases",fmt(report.total)],["Paid",fmt(report.paid)],["Outstanding",fmt(report.open)],["Overdue",fmt(report.overdue)]]}/>
  <p>Open purchase orders · {report.active}</p><p className="muted">Supported products · {items.map(i=>i.name).join(", ")||"No products linked"}</p>
  {!contact.archived&&<PayeeReview data={data} run={run} id={contact.id} kind="supplier"/>}
  <details className="entry supplier-history" open={purchases.length+bills.length<=6}>
   <summary>Purchase history · {purchases.length+bills.length}</summary>
   {!purchases.length&&!bills.length&&<p className="muted">No purchases in this currency.</p>}
   {purchases.map(d=><div key={d.id} className="entry">
    <div className="row"><button onClick={()=>open(d.id)}>{d.number}</button><b>{fmt(d.total)}</b></div>
    <small>{d.closed_at?"Closed":d.state!=="approved"?d.state:d.delivery==="received"?"Received":d.delivery==="partial"?"Partially received":d.sent_at?"Sent":"Approved"} · Expected {d.due}</small>
   </div>)}
   {bills.map(d=><div key={d.id} className="entry">
    <div className="row"><button onClick={()=>open(d.id)}>{d.number}</button><b>{status(d)}</b></div>
    <small>{data.documents.find(x=>x.id===d.source)?.number} · Due {d.due}</small>
    <p>Billed {fmt(d.total)}{!!d.credited&&" · Credit "+fmt(d.credited)}{d.state==="issued"&&" · Balance "+fmt(outstanding(d))}</p>
   </div>)}
  </details>
  <h3>Payment history</h3>
  {!report.payments.length&&<p className="muted">No external payments recorded.</p>}
  {report.payments.map(p=><div className="row entry" key={p.id}><button onClick={()=>open(p.id)}>{p.reference}</button><span>{p.reversed_at?"Reversed":p.created_at.slice(0,10)} · {fmt(p.amount)}</span></div>)}
 </section>;
}

export function PayeeReview({data,run,kind,id}:Base&{kind:string;id:string}){
 if(!data.lab||!reviewer(data.role)||data.plan!=="standard")return null;
 const links=data.operations?.payees.filter(p=>p.subject===id)??[];
 const pending=links.find(p=>p.state==="pending"),active=links.find(p=>p.state==="approved");
 return <details className="entry no-print"><summary>Test beneficiary · {active?.label||"Unassigned"}</summary>
  <p className="muted">Use a fictional label. A different reviewer must approve the test link. No bank details are used.</p>
  {pending?<div className="bar"><b>{pending.label} · awaiting review</b>{permits(data,"reviewPayee")&&pending.actor!==data.actor&&[true,false].map(approve=>
    <button key={String(approve)} onClick={()=>void run({action:"reviewPayee",approve,id:pending.id})}>{approve?"Approve":"Reject"} test link</button>)}</div>:
    cashier(data.role)&&permits(data,"proposePayee")&&<form className="bar" onSubmit={e=>void run({action:"proposePayee",kind,id,label:formValues(e).label})}>
     <Field label="Reference beginning TEST-" name="label" required/><button>Request review</button></form>}
 </details>;
}
export function TestPlan({data,run,d}:Base&{d:Doc}){
 const ops=data.operations;
 if(!ops||!data.lab||!reviewer(data.role)||data.plan!=="standard"||d.state!=="issued")return null;
 const payee=ops.payees.find(x=>x.subject===(d.kind==="bill"?d.contact:d.body.employee)&&x.state==="approved");
 const list=ops.plans.filter(x=>x.document===d.id);
 const p=list.find(x=>!["cancelled","failed","rejected"].includes(x.state));
 const decide=(step:string,label:string)=>p&&<button onClick={()=>void run({action:"paymentDecision",id:d.id,plan:p.id,expectedState:p.state,step})}>{label}</button>;
 const cash=cashier(data.role);
 return <section className="panel ops payment-plan no-print"><p className="eyebrow">Test payments only</p><h3>{d.kind==="bill"?"Supplier payment":d.kind==="expense"?"Reimbursement":"Salary payment"}</h3>
   <p className="muted">Test results stay separate from external payments, receipts and balances.</p>
   {!payee?<p>Approve a test beneficiary on the supplier or employee profile.</p>:!p&&cash&&!!outstanding(d)&&<form onSubmit={e=>{
     void run({...formValues(e),action:"planPayment",id:d.id,payee:payee.id,amount:outstanding(d)});
   }}><p>{payee.label} · {money(outstanding(d),d.currency)}</p>
    <div className="fields"><Field name="due" type="date" value={today()} label="Payment date" required/>
    <Select name="method" label="Test method" values={["transfer","card","wallet"]}/></div><button className="primary">Schedule for review</button></form>}
   {list.map(x=><div className="row entry" key={x.id}><span>{x.due} · {x.method} · {money(x.amount,d.currency)}</span><b>{x.state}</b></div>)}
   {p&&<div className="bar">
    {p.state==="review"&&p.author!==data.actor&&<>{decide("approved","Approve payment test")}{decide("rejected","Reject payment test")}</>}
    {p.state==="approved"&&cash&&p.due<=today()&&(p.method==="transfer"?decide("pending","Start bank test"):<>{decide("approve","Simulate success")}{p.method==="card"&&decide("decline","Simulate decline")}</>)}
    {p.state==="pending"&&cash&&<>{decide("receive","Confirm test transfer")}{decide("reject","Fail test transfer")}</>}
    {cash&&["approved","review"].includes(p.state)&&decide("cancel","Cancel test")}
   </div>}
 </section>;
}

export function Procurement({data,run,d}:Base&{d:Doc}){
 const can=editor(data.role)&&data.plan==="standard",cash=can&&cashier(data.role);
 const ops=data.operations;
 const next=(stage:string)=>{
   const reason=stage==="cancel"?prompt("Why cancel this order?"):undefined;
   if(stage==="cancel"?!reason?.trim():!confirm("Record this change for "+d.number+"?"))return;
   void run({action:"purchaseStage",id:d.id,expectedState:d.state,next:stage,reason});
 };
 const events=data.fulfilments?.filter(x=>x.document===d.id&&x.kind==="supplier_return")??[];
 const email=data.contacts.find(x=>x.id===d.contact)?.details.email;
 return <section className="panel ops no-print"><p className="eyebrow">Procurement · {d.number}</p>
   <h3>{d.closed_at?"Closed":d.state==="approved"?(d.delivery==="open"?d.sent_at?"Sent":"Approved":d.delivery==="partial"?"Partially received":"Received"):d.state}</h3>
   <p>Expected {d.due} · {d.body.location||"Main"}</p>
   {d.cancelled_reason&&<p>{d.cancelled_reason}</p>}
   <Files data={data} run={run} kind="purchase" id={d.id} locked={!["draft","pending"].includes(d.state)}/>
   {can&&!d.closed_at&&<div className="bar">
    {d.state==="draft"&&<button className="primary" onClick={()=>next("submit")}>Submit for approval</button>}
    {d.state==="approved"&&<>
      {email&&/^[-A-Za-z0-9._+]+@[A-Za-z0-9.-]+$/.test(email)&&<a href={"mailto:"+email+"?subject="+encodeURIComponent("Purchase order "+d.number)+"&body="+encodeURIComponent("Please review the attached purchase order "+d.number+".")}>Draft email · attach saved PDF</a>}
      {!d.sent_at&&<button onClick={()=>next("sent")}>Mark sent</button>}
      {cash&&d.delivery==="received"&&<button onClick={()=>next("close")}>Close purchase</button>}
    </>}
    {d.delivery==="open"&&(["draft","pending"].includes(d.state)||cash&&d.state==="approved")&&<button onClick={()=>next("cancel")}>Cancel purchase</button>}
   </div>}
   {events.map(m=>{
     const decision=ops?.returns.find(x=>x.movement===m.request);
     return <div className="entry" key={m.request}><b>Returned · {m.quantity} × {data.items.find(x=>x.id===m.item)?.name} · {m.reference}</b>
      {decision?<p>{decision.resolution} · {decision.reference} · {money(decision.amount,d.currency)}</p>:cash&&<form onSubmit={e=>{
        const f=formValues(e);if(confirm("Record this supplier outcome once?"))void run({...f,action:"resolveReturn",id:d.id,movement:m.request,amount:minor(f.amount)});
      }}><div className="fields"><Select name="resolution" label="Resolution" values={["replacement","credit"]}/>
        <Field name="reference" label="Supplier reference" required/><Field name="amount" type="money" label="Net credit before tax (credit only)"/></div>
       <p>Credit reduces the current or next matched bill. Enter the original total when matching. Review tax and paid amounts separately.</p>
       <button>Resolve return</button></form>}
     </div>;
   })}
 </section>;
}
function ExpenseRejection({d,run}:{d:Doc;run:Run}){
 const [reason,setReason]=useState<string|null>(null);
 if(reason===null)return <button type="button" onClick={()=>setReason("")}>Reject with reason</button>;
 return <div className="entry w-full" role="group" aria-label="Expense rejection">
  <h4>Reject {money(d.total,d.currency)}?</h4>
  <p>Explain why this expense cannot be approved. The reason will appear on the expense record.</p>
  <label>Rejection reason
   <textarea aria-label="Rejection reason" className="w-full" rows={3} required maxLength={300}
     value={reason} onChange={e=>setReason(e.target.value)}/>
  </label>
  <p className="muted">{reason.length} of 300 characters</p>
  <div className="bar">
   <button type="button" onClick={()=>setReason(null)}>Cancel rejection</button>
   <button type="button" disabled={!reason.trim()} onClick={()=>void run({action:"reject",id:d.id,reason:reason.trim()})}>Confirm rejection</button>
  </div>
 </div>;
}
export function Expense({data,run,d}:Base&{d:Doc}){
 const finance=cashier(data.role)&&data.plan==="standard";
 const review=reviewer(data.role)&&data.plan==="standard"&&(data.actor!==d.author||
   !d.body.claim&&data.role==="owner"&&data.preferences.approval==="Owner operated");
 const claim=d.body.claim;
 if(d.state==="draft")return <section className="panel ops no-print">
   <h3>Expense draft</h3><p>Unallocated · {money(d.total-(d.body.allocations??[]).reduce((sum,row)=>sum+row.amount,0),d.currency)}</p>
   <p>Submit the full allocation to send this expense for approval.</p>
 </section>;
 return <section className="panel ops no-print">
  <p className="eyebrow">{claim?"Employee reimbursement":"Expense"} · {d.body.category}</p>
  <h3>{d.state==="issued"?outstanding(d)?"Approved · balance due":"Paid":d.state==="rejected"?"Rejected":claim?d.claim_reviewer?"Awaiting finance":"Awaiting manager":"Awaiting approval"}</h3>
  <p>{d.body.expenseDate||d.issued} · {d.body.department} · {d.body.method} · {d.body.taxTreatment}</p>
  {d.body.cardTransaction&&<p>Already settled by card. Approval records the payment without charging again.</p>}
  {d.origin_ref&&<p>Transaction · {d.origin_ref}</p>}
  {d.body.employee&&<p>Employee · {data.assignees.find(x=>x.id===d.body.employee)?.full_name||"Existing employee record"}</p>}
  {d.decision_reason&&<p>{d.decision_reason}</p>}
  <Files data={data} run={run} id={d.id} kind="expense" locked={d.state!=="pending"||!!d.claim_reviewer}/>
  {claim&&d.state==="pending"&&!d.claim_reviewer&&<p className="muted">Attach a receipt before manager review. A separate finance reviewer must approve the reimbursement.</p>}
  {d.state==="pending"&&review&&<div className="bar">
   {claim&&!d.claim_reviewer?<button onClick={()=>void run({action:"reviewClaim",id:d.id})}>Confirm manager review</button>:
     (!d.body.cardTransaction||finance)&&(!claim||finance&&d.claim_reviewer!==data.actor)&&<button className="primary" onClick={()=>void run({action:"approve",id:d.id})}>Approve expense</button>}
   <ExpenseRejection key={d.id} d={d} run={run}/>
  </div>}
  {d.next_expense&&d.state==="issued"&&<div className="entry"><p>Monthly · Next expense {d.next_expense}</p>
    {finance&&<div className="bar">{d.next_expense<=today()&&<button onClick={()=>void run({action:"expenseCycle",id:d.id,cycle:d.next_expense})}>Create for review</button>}
     <button onClick={()=>{if(confirm("Stop future expenses?"))void run({action:"expenseCycle",id:d.id,cycle:d.next_expense,stop:true});}}>Stop recurrence</button></div>}</div>}
  {claim&&<TestPlan data={data} run={run} d={d}/>}
 </section>;
}
export function Budgets({data,run}:Base){
 const [month,setMonth]=useState(today().slice(0,7)),[currency,setCurrency]=useState("NGN");
 const [category,categoryFor]=useState("Operating");
 const list=budgetSummary(data,month,currency);
 const fmt=(n:number)=>money(n,currency);
 const can=cashier(data.role)&&data.plan==="standard";
 return <section className="panel ops budget-ops">
  <p className="eyebrow">Expenses · Monthly report</p><h2>Spending and budgets</h2>
  <div className="fields"><label>Month<input type="month" value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value);}}/></label>
   <label>Currency<select value={currency} onChange={e=>setCurrency(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select></label></div>
  <Facts rows={[["Approved",fmt(list.reduce((n,x)=>n+x.approved,0))],["Awaiting review",fmt(list.reduce((n,x)=>n+x.pending,0))],["Allocated",fmt(list.reduce((n,x)=>n+(x.budget??0),0))]]}/>
  {!list.length&&<p>No expenses or limits for this month.</p>}
  {list.map(x=><div key={x.category} className="entry"><div className="row"><b>{x.category}</b><span>{fmt(x.approved)} of {x.budget?fmt(x.budget):"no limit"}</span></div>
   {x.budget&&<progress className="order-progress" max={x.budget} value={Math.min(x.approved,x.budget)}/>}
   {x.remaining!==null&&<p className={x.remaining<0?"over-budget":"muted"}>{fmt(Math.abs(x.remaining))} {x.remaining<0?"over budget":x.remaining<x.pending?"left · pending expenses would exceed budget":"remaining"}</p>}
  </div>)}
  {can&&<><details className="entry"><summary>Allocate a category budget</summary><form onSubmit={e=>{
    const f=formValues(e);void run({...f,action:"budget",month:month+"-01",currency,amount:minor(f.amount)});
  }}><div className="fields"><label>Category<input name="category" list="cost-categories" required maxLength={60}/></label><datalist id="cost-categories">{data.operations?.categories.map(x=><option value={x} key={x}/>)}</datalist>
    <Field label={"Limit · "+currency} name="amount" required type="money"/></div>
    <p className="muted">A new category becomes available for future expenses.</p><button>Save monthly budget</button></form></details>
   <details className="entry"><summary>Import a settled business card expense</summary>
    <label>Category<select value={category} onChange={e=>categoryFor(e.target.value)}>{data.operations?.categories.filter(x=>x!=="Reimbursement").map(x=><option key={x}>{x}</option>)}</select></label>
    {data.operations?.cardExpenses.length===0&&<p>No unmatched settled transactions.</p>}
    {data.operations?.cardExpenses.map(x=><div key={x.id} className="row entry"><span>{x.day} · {x.merchant} · {money(x.amount,x.currency)}</span>
     <button onClick={()=>void run({action:"expense",name:x.merchant||"Card transaction",category,amount:x.amount,currency:x.currency,cardTransaction:x.id,originRef:x.reference,reference:x.reference,due:x.day})}>Import for review</button></div>)}</details></>}
 </section>;
}
export function Projects({data,run,open}:Base&{open:(id:string)=>void}){
 const [selected,pick]=useState("");
 const projects=data.operations?.projects??[],p=projects.find(x=>x.id===selected)??projects[0];
 const r=p&&projectSummary(data,p),fmt=(n:number)=>money(n,p.currency);
 return <section className="panel ops project-ops">
  <p className="eyebrow">Projects and contracts</p>
  {editor(data.role)&&data.plan==="standard"&&<details className="entry"><summary>New project or contract</summary>
   <form onSubmit={e=>{const f=formValues(e);void run({...f,action:"project",contract:minor(f.contract),budget:minor(f.budget)});}}>
    <div className="fields"><Field label="Project name" name="name" required max={100}/>
    <label>Customer<select name="customer" required><option value="">Choose</option>{data.contacts.filter(x=>x.kind==="customer"&&!x.archived).map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>
    <label>Owner<select name="manager" required><option value="">Choose</option>{data.assignees.map(x=><option value={x.id} key={x.id}>{x.full_name}</option>)}</select></label>
    <Field label="Start" name="starts" type="date" required/><Field label="Expected completion" name="ends" type="date" required/>
    <Select label="Currency" name="currency" values={currencies}/><Field label="Contract value" name="contract" type="money" required/>
    <Field label="Budget" name="budget" type="money" required/><Field label="Notes" name="notes"/></div>
    <p className="muted">Existing entries with the same project name, currency and customer will be included.</p><button className="primary">Create project</button>
   </form></details>}
  {!p?<p>Create a contract to track its costs and collections.</p>:<>
   <label>Project<select value={p.id} onChange={e=>pick(e.target.value)}>{projects.map(x=><option value={x.id} key={x.id}>{x.name} · {x.currency}</option>)}</select></label>
   <div className="row"><h2>{p.name}</h2><span className="pill">{p.closed_at?"Closed":"Active"}</span></div>
   <p>{data.contacts.find(x=>x.id===p.customer)?.name} · {data.assignees.find(x=>x.id===p.manager)?.full_name||"Assigned owner"}</p>
   <p className="muted">{p.starts} – {p.ends} · {p.notes}</p>
   <Facts rows={[["Contract",fmt(p.contract)],["Invoiced",fmt(r.invoiced)],["Collected",fmt(r.received)],["Receivable",fmt(r.receivable)]]}/>
   <div className="profit"><small>{r.estimated?"Estimated contribution":"Project contribution"}</small><strong>{fmt(r.contribution)}</strong>
    <p>Gross margin {r.margin===null?"pending":r.margin.toFixed(1)+"%"} · {fmt(Math.abs(r.remaining))} {r.remaining<0?"over budget":"left in budget"}</p></div>
   {([["Sales before tax",r.netSales],["Stock and supplier costs",r.stockCost+r.billCost],["Direct costs and delivery",r.direct],["Gross profit",r.gross],["Earned commission",r.commission],["Other attributable expenses",r.expenses-r.direct]] as [string,number][]).map(([k,n])=>
     <div className="row entry" key={k}><span>{k}</span><b>{fmt(n)}</b></div>)}
   <p className="muted">Based on delivered sales after discounts, excluding sales tax. Missing costs can overstate profit. Payroll and capital expenditure are excluded.</p>
   <Files data={data} run={run} id={p.id} kind="project" locked={!!p.closed_at}/>
   <details className="entry"><summary>Documents and payment history · {r.docs.length} records</summary>
    {r.docs.map(x=><button key={x.id} onClick={()=>open(x.id)}>{x.number} · {x.state}</button>)}
    {r.payments.map(x=><button key={x.id} onClick={()=>open(x.id)}>{x.reference} · {x.reversed_at?"Reversed":fmt(x.amount)}</button>)}
   </details>
   {cashier(data.role)&&data.plan==="standard"&&<button onClick={()=>{if(confirm("Change project status?"))void run({action:"projectStage",id:p.id,close:!p.closed_at});}}>{p.closed_at?"Reopen project":"Close project"}</button>}
  </>}
 </section>;
}
