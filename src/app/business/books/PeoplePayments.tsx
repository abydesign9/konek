import {adjusted} from "@/lib/books/balances";
import {useState} from "react";
import {permits,approvalKinds,reviewers,sources,requirements,type Route} from "@/lib/books/routing";
import {bases,events,header,parseBatch,batchTotals,statement,shareOf,type People,type Transfer} from "@/lib/books/incentive";
import {cashier,today,type Desk} from "@/lib/books/model";
import {money,minor,currencies} from "@/lib/books/math";
import {csv} from "@/lib/books/report";
import {formValues} from "./Operations";
import {Field,Select,type Run} from "./Compose";

type Props={data:Desk;run:Run;people:People};
export function download(name:string,value:string,excel=false){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob([value],{type:excel?"application/vnd.ms-excel;charset=utf-8":"text/csv;charset=utf-8"}));link.download=name+(excel?".xml":".csv");
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),500);
}
export function Stats({items}:{items:[string,string|number,string][]}){
 return <div className="rv-metrics">{items.map(([k,n,t])=><div key={k}>{k}<strong>{n}</strong><small>{t}</small></div>)}</div>;
}
const format=(c:string)=>(amount:number)=>money(amount,c).replace(/\.00$/,"");
function NewRule({data,run,people}:Props){
 const [id,select]=useState(""),[basis,choose]=useState("revenue");
 const invoices=data.documents.filter(d=>d.kind==="invoice"&&d.state==="issued"&&!d.disputed&&!people.awards.some(a=>a.invoice===d.id));
 const d=invoices.find(d=>d.id===id),staff=data.operations!.workers.filter(e=>e.state==="active"&&e.status==="active");
 return <details className="panel"><summary>New commission rule</summary>
 <form onSubmit={e=>{
   const f=formValues(e);
   void run({action:"commissionRule",invoice:id,team:staff.filter(x=>f[x.id]).map(x=>({employee:x.id,share:minor(f[x.id])})),
    event:f.event,basis,due:f.due,item:f.item,customer:f.customer?d?.contact:"",tax:!!f.tax,discount:!!f.discount,deposit:!!f.deposit,delivery:!!f.delivery,
    ...Object.fromEntries(["fixed","rate","cost","target","upper"].map(k=>[k,minor(f[k]||"")]))});
 }}>
 <div className="fields"><label>Invoice<select required value={id} onChange={e=>select(e.target.value)}><option value="">Select invoice</option>
 {invoices.map(x=><option key={x.id} value={x.id}>{x.number} · {x.body.contact} · {money(x.total,x.currency)}</option>)}</select></label>
 <label>Calculation<select value={basis} onChange={e=>choose(e.target.value)}>{bases.map(v=><option value={v} key={v}>{v==="profit"?"Gross profit":v}</option>)}</select></label>
 <Select label="Earn on" name="event" values={events}/><Field name="due" type="date" value={today()} label="Pay from" required/>
 {basis!=="fixed"?<Field name="rate" label="Rate (%)" type="money" required/>:<Field name="fixed" label="Fixed amount" type="money" required/>}
 {basis==="profit"&&<Field name="cost" label="Attributable cost" type="money" required/>}
 {["tiered","target"].includes(basis)&&<Field name="target" label="Invoice threshold" type="money" required/>}
 {basis==="tiered"&&<Field name="upper" label="Rate above threshold (%)" type="money" required/>}
 <label>Eligible product or service<select key={id} name="item"><option value="">All invoice lines</option>{d?.body.lines.map((x,i)=><option value={x.item} key={i}>{x.name}</option>)}</select></label></div>
 <div className="bar">{Object.entries({discount:"Deduct discounts",tax:"Include tax",delivery:"Include delivery",deposit:"Include deposits",customer:"Limit to this customer"}).map(([k,l])=>
 <label key={k}><input name={k} type="checkbox" defaultChecked={["discount","deposit"].includes(k)}/> {l}</label>)}</div>
 <h3>Sales team</h3><p>Enter shares totalling 100%. Leave other employees blank. Rules are fixed to the invoice once submitted.</p>
 <div className="fields">{staff.map(e=><Field key={e.id} name={e.id} label={e.full_name+" (%)"} type="money"/>)}</div>
 <button className="primary" disabled={!staff.length||!d}>Submit for independent review</button></form></details>;
}
function Commissions(p:Props){
 const {data,people,run}=p,[employee,who]=useState(""),[currency,set]=useState("NGN");
 const workers=data.operations!.workers.length?data.operations!.workers:data.employees,fmt=format(currency);
 const lines=people.awards.filter(a=>data.documents.some(d=>d.id===a.invoice)).flatMap(a=>a.rule.team.filter(x=>!employee||employee===x.employee).map(x=>({
   a,s:statement(data,a,x.employee),employee:x.employee,name:workers.find(e=>e.id===x.employee)?.full_name||"Former employee"
 }))).filter(x=>x.s.invoice.currency===currency);
 const sum=(key:"earned"|"paid"|"reserved")=>fmt(lines.reduce((n,x)=>n+x.s[key],0));
 const potential=(x:typeof lines[number])=>shareOf(x.a.rule,x.s.potential,x.employee);
 return <><div className="rv-actions my-4"><select aria-label="Employee statement" value={employee} onChange={e=>who(e.target.value)}><option value="">All employees</option>
 {workers.map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select><select aria-label="Statement currency" value={currency} onChange={e=>set(e.target.value)}>{currencies.map(c=><option key={c}>{c}</option>)}</select>
 <button onClick={()=>download("commissions",csv([["Employee","Invoice","Currency","Potential","Earned","Paid","In payroll","Unallocated","Excess","Pay from","Status"],...lines.map(x=>[x.name,x.s.invoice.number,currency,potential(x)/100,x.s.earned/100,x.s.paid/100,x.s.reserved/100,Math.max(0,x.s.due)/100,Math.max(0,-x.s.due)/100,x.a.rule.due,x.s.state])]))}>Export statement</button></div>
 <Stats items={[["Earned",sum("earned"),"Before payouts"],["Remaining",fmt(lines.reduce((n,x)=>n+potential(x)-x.s.earned,0)),"Potential earnings"],["In payroll",sum("reserved"),"Allocated to a pay run"],["Paid",sum("paid"),"Confirmed in test"]]}/>
 {cashier(data.role)&&permits(data,"commissionRule")&&<NewRule {...p}/>}
 <section className="panel"><h2>Commission statements</h2>{!lines.length&&<p>No commissions in this selection.</p>}
 {lines.map(({a,s,name,employee})=><div className="entry" key={a.id+employee}>
 <div className="row"><div><strong>{name}</strong><p>{s.invoice.number} · {s.invoice.body.contact} · {a.rule.basis} · {a.rule.event}</p></div>
 <strong>{fmt(s.earned)}</strong><span className="pill" data-outcome={s.state}>{s.state}</span></div>
 <p>Pay from {a.rule.due} · {a.rule.basis==="fixed"?fmt(a.rule.fixed):a.rule.rate/100+"%"} · Eligible {fmt(s.eligible)}{a.rule.target>0?" of "+fmt(a.rule.target):""}</p>
 <p>Paid {fmt(s.paid)} · In payroll {fmt(s.reserved)} · Unallocated {fmt(Math.max(0,s.due))}</p>
 {s.due<0&&<p role="alert">Review excess of {fmt(-s.due)} before further payouts. No automatic clawback.</p>}
 {permits(data,"commissionReview")&&a.actor!==data.actor&&a.approved!==s.earnedTotal&&(s.earnedTotal>0||a.approved!==null)&&
 <form className="bar" onSubmit={e=>{const f=formValues(e);void run({action:"commissionReview",id:a.id,version:a.version,amount:s.earnedTotal,note:f.note});}}>
 <Field name="note" label="Review note" required={a.approved!==null}/><button>Approve team total {fmt(s.earnedTotal)}</button></form>}
 </div>)}</section></>;
}
function Upload({data,people,run}:Props){
 const [input,set]=useState(""),[error,warn]=useState(""),[currency,choose]=useState("NGN"),[group,label]=useState(""),[branch,place]=useState(""),[department,unit]=useState("");
 const payees=data.operations!.payees.filter(p=>p.state==="approved");
 let rows:ReturnType<typeof parseBatch>=[],message="";
 try{if(input){rows=parseBatch(input);batchTotals(rows);for(const x of rows){
   if(payees.filter(p=>p.label===x.label).length!==1)throw Error("Use an approved test beneficiary on "+x.reference+".");
   if(people.transfers.some(t=>t.reference===x.reference))throw Error("Reference already used on "+x.reference+".");
 }}}catch(e){message=(e as Error).message;rows=[];}
 const totals=batchTotals(rows),fmt=format(currency);
 return <details className="panel"><summary>Create a payment batch</summary>
 <p>Choose approved test beneficiaries. Wallet is free, card costs 1% and a transfer costs 25.00 per row in the chosen currency. These are example fees.</p>
 <div className="bar"><button onClick={()=>download("test-payments",header+"\n")}>CSV template</button>
 {people.batches.map(b=><button key={b.id} onClick={()=>{choose(b.currency);label(b.label);set([header,...people.transfers.filter(x=>x.batch===b.id).map(x=>[payees.find(p=>p.id===x.payee)?.label,"",x.category,(x.amount/100).toFixed(2),x.method].join(","))].join("\n"));}}>Reuse {b.label}</button>)}</div>
 <div className="fields"><label>Group name<input value={group} maxLength={70} onChange={e=>label(e.target.value)}/></label>
 <label>Currency<select value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>
 <label>Branch<input value={branch} maxLength={100} onChange={e=>place(e.target.value)}/></label>
 <label>Department<input value={department} maxLength={80} onChange={e=>unit(e.target.value)}/></label>
 <label>Upload CSV<input type="file" accept=".csv" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;set("");warn("");
 if(file.size>50000){warn("Choose a file up to 50 KB.");return;}try{set(await file.text());}catch{warn("Unable to open file.");}}}/></label></div>
 <p>Use Payroll, Supplier, Contractor, Reimbursement, Commission or Other. Enter a new reference for every payment.</p>
 <label>Payment rows<textarea rows={5} placeholder={header} value={input} maxLength={50000} onChange={e=>{set(e.target.value);warn("");}}/></label>
 <details><summary>Approved beneficiaries ({payees.length})</summary>{payees.map(x=><p key={x.id}>{x.label} · {x.kind}</p>)}</details>
 {(error||message)&&<p role="alert">{error||message}</p>}
 {!!rows.length&&<><p>{rows.length} payments · {fmt(totals.sum)} + {fmt(totals.fees)} fees</p>
 {rows.map(r=><p key={r.reference}>{r.reference} · {r.label} · {r.method} · {fmt(r.amount)} + {fmt(r.fee)}</p>)}
 <button className="primary" disabled={!group.trim()} onClick={()=>void run({action:"submitBatch",branch,department,csv:input,label:group,currency,debit:totals.debit})}>Submit {fmt(totals.debit)} for approval</button></>}</details>;
}
function Batch({data,people,run,b}:{b:People["batches"][number]}&Props){
 const [filter,choose]=useState("All"),[declines,mark]=useState<string[]>([]);
 const can=cashier(data.role)&&permits(data,"batchRun"),fmt=format(b.currency),rows=people.transfers.filter(x=>x.batch===b.id),t=batchTotals(rows);
 const ready=rows.filter(x=>x.state==="ready"),approved=b.state==="approved";
 const control=people.controls.find(c=>c.currency===b.currency),reviews=people.reviews.filter(r=>!r.expired&&r.subject===b.id&&r.version===(control?.version||0));
 const policy=requirements(control,"batch",t.debit,rows.map(x=>({method:x.method,branch:b.branch,department:b.department}))),needed=policy.count;
 function execute(list:Transfer[],decision?:string){
   const reason=decision?window.prompt("Reason for this test decision")?.trim():"";
   if(decision&&!reason)return;
   void run({action:"batchRun",id:b.id,rows:list.map(x=>({id:x.id,revision:x.revision,reason,scenario:decision||
    (x.method==="transfer"?"pending":declines.includes(x.id)?"decline":"approve")}))});
 }
 return <section className="panel">
 <div className="row"><div><h2>{b.label}</h2><p>{rows.length} payments · {fmt(t.sum)} + {fmt(t.fees)} fees · {reviews.length}/{needed} approvals · {[b.branch,b.department,...policy.roles].filter(Boolean).join(" · ")}</p></div>
 <span className="pill" data-outcome={approved?t.status:b.state}>{approved?t.status:b.state}</span></div>
 <Stats items={[["Total debit",fmt(t.debit),"Including test fees"],["Confirmed",t.confirmed,"No further action"],["Failed",t.failed,"Eligible for retry"],["Pending",t.pending,"Reconcile first"]]}/>
 <div className="bar"><select aria-label="Filter batch" value={filter} onChange={e=>choose(e.target.value)}>{["All","confirmed","pending","failed","ready"].map(v=><option key={v}>{v}</option>)}</select>
 <button onClick={()=>download("payment-report",csv([["Reference","Beneficiary","Category","Method","Currency","Amount","Fee","Outcome","Events"],...rows.map(x=>[x.reference,data.operations!.payees.find(p=>p.id===x.payee)?.label||"",x.category,x.method,b.currency,x.amount/100,x.fee/100,x.state,x.revision])]))}>Export batch</button>
 {permits(data,"batchReview")&&b.state!=="cancelled"&&b.actor!==data.actor&&!reviews.some(r=>r.actor===data.actor)&&(ready.length>0||t.failed>0)&&<button onClick={()=>void run({action:"batchReview",id:b.id})}>Approve {fmt(t.debit)}</button>}
 {permits(data,"batchReview")&&b.state!=="cancelled"&&ready.length===rows.length&&<button onClick={()=>{const reason=prompt("Cancellation reason");if(reason)void run({action:"batchCancel",id:b.id,reason});}}>Cancel batch</button>}
 {approved&&can&&ready.length>0&&<button className="primary" onClick={()=>execute(ready)}>Run {ready.length} test payments</button>}</div>
 {rows.filter(x=>filter==="All"||x.state===filter).map(x=><div key={x.id} className="entry"><div className="row">
 <div><strong>{x.reference}</strong><p>{data.operations!.payees.find(p=>p.id===x.payee)?.label} · {x.category} · {x.method}</p></div><strong>{fmt(x.amount)}</strong><span className="pill" data-outcome={x.state}>{x.state}</span>
 {approved&&can&&x.state==="ready"&&x.method==="card"&&<label><input type="checkbox" checked={declines.includes(x.id)} onChange={e=>mark(e.target.checked?[...declines,x.id]:declines.filter(id=>id!==x.id))}/> Simulate decline</label>}
 {approved&&can&&x.state==="failed"&&<button onClick={()=>execute([x],x.method==="transfer"?"pending":"approve")}>Retry failed row</button>}
 {approved&&can&&x.state==="pending"&&<><button onClick={()=>execute([x],"receive")}>Confirm receipt</button><button onClick={()=>execute([x],"reject")}>Confirm failure</button></>}</div>
 {!!x.revision&&<details><summary>History ({x.revision})</summary>{people.events.filter(y=>y.transfer===x.id).map(y=><p key={y.revision}>{y.created_at.slice(0,10)} · {y.outcome} {y.reason}</p>)}</details>}</div>)}</section>;
}
function PolicyEditor({current,run,currency}:{current?:People["controls"][number];run:Run;currency:string}){
 const [rules,update]=useState<Route[]>(current?.rules||[]),[error,warn]=useState("");
 return <>
 <h3>Review conditions</h3>
 <p>All matching conditions apply. An unspecified branch or department keeps the stricter review. The preparer cannot sign.</p>
 {rules.map((r,i)=><div className="row entry" key={i}><div><b>{r.review} · {money(r.floor,currency)} and above</b>
  <p>{r.kind} · {r.source} · {r.branch||"All branches"} · {r.department||"All departments"}</p></div>
  <button onClick={()=>update(rules.filter((_,j)=>j!==i))}>Remove</button></div>)}
 <form onSubmit={ev=>{const f=formValues(ev),floor=minor(f.floor);
  if(floor<0){warn("Check the amount.");return;}warn("");update([...rules,{kind:f.kind,source:f.source,branch:f.branch.trim(),department:f.department.trim(),review:f.review,floor}]);ev.currentTarget.reset();
 }}>
 <div className="fields"><Select name="kind" label="Payment type" values={approvalKinds}/><Select name="source" label="Method" values={sources}/>
 <Field name="branch" label="Branch" max={100}/><Field name="department" label="Department" max={80}/>
 <Field name="floor" label="From amount" type="money"/><Select name="review" label="Require" values={reviewers}/></div>
 {error&&<p role="alert">{error}</p>}<button disabled={rules.length>=20}>Add condition</button></form>
 <form className="entry" onSubmit={e=>{const f=formValues(e);void run({action:"limitRule",rules,currency,threshold:minor(f.threshold),reason:f.reason,version:current?.version||0});}}>
 <div className="fields"><Field label="Dual approval from" name="threshold" value={current?(current.threshold/100).toFixed(2):""} type="money" required/>
 <Field label="Reason for change" name="reason" required/></div><button className="primary">Save approval limit and conditions</button></form></>;
}
function Approvals({data,people,run}:Props){
 const [currency,choose]=useState("NGN"),current=people.controls.find(x=>x.currency===currency);
 return <><section className="panel"><h2>Payroll and bulk payments</h2>
 <p>One independent approval is always required. A payment at or above the limit needs two separate reviewers. Changes require a fresh review of outstanding payments.</p>
 {people.controls.map(x=><p key={x.currency}>{money(x.threshold,x.currency)} · {x.reason}</p>)}
 {data.role==="owner"&&<><label>Currency<select value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>
 <PolicyEditor key={currency+current?.version} current={current} currency={currency} run={run}/></>}</section>
 <section className="panel"><h2>Review history</h2>{!people.reviews.length&&<p>No decisions recorded.</p>}{people.reviews.map(x=><div className="entry" key={[x.subject,x.actor,x.version,x.profile_version].join(":")}>{x.expired&&<b>Previous access · </b>}
 {x.created_at.slice(0,10)} · {x.role} · {x.kind} · {people.batches.find(b=>b.id===x.subject)?.label||data.operations!.cycles.find(c=>c.id===x.subject)?.period||data.documents.find(d=>d.id===people.awards.find(a=>a.id===x.subject)?.invoice)?.number} {x.note}</div>)}</section></>;
}
export function PeoplePayments({data,run,tab}:{data:Desk;run:Run;tab:string}){
 const people=data.operations?.people;
 if(!people&&tab==="Commissions")return <Register data={data}/>;
 if(!people)return <p className="panel">Simulations require the isolated test workspace and financial review access.</p>;
 const props={data,run,people};
 return <div className="rv-settle"><p className="muted">No funds move and no bank instructions are sent.</p>
 {tab==="Commissions"?<Commissions {...props}/>:tab==="Approvals"?<Approvals {...props}/>:<>
 {cashier(data.role)&&permits(data,"submitBatch")&&<Upload {...props}/>}
 {!people.batches.length&&<p className="panel">No batches yet. Approve test beneficiaries in Payroll or Purchases to get started.</p>}
 {people.batches.map(b=><Batch {...props} b={b} key={b.id}/>)}</>}</div>;
}

export function Register({data,open}:{data:Desk;open?:(id:string)=>void}){
 const [month,period]=useState(""),[employee,who]=useState(""),[currency,set]=useState("NGN");
 const payroll=Boolean(open);
 const [sample,toggle]=useState(false);
 const examples=["Ada Bello","Kola James","Tomi Musa"].map((name,i)=>{
   const gross=[24000000,18000000,21000000][i],deductions=gross/10;
   return {id:String(i),name,ref:(payroll?"PAY":"INV")+"-SAMPLE-00"+(i+1),state:payroll?"Approved":"Issued",
     period:payroll?"2026-12":["Studio A","Market B","Supply C"][i],
     amounts:payroll?[gross,deductions,gross-deductions]:[[1250000,250000],[900000,0],[600000,400000]][i]};
 });
 const rows=sample?examples.filter(r=>currency==="NGN"&&(!employee||employee===r.id)&&(!payroll||!month||month===r.period)):data.documents.filter(d=>d.currency===currency&&(payroll?
   d.kind==="payroll"&&(!month||month===d.body.period)&&(!employee||employee===d.body.employee):
   d.kind==="invoice"&&d.state==="issued"&&d.body.commission>0&&(!employee||employee===d.body.salespersonId)))
   .map(d=>{
     const b=d.body,c=payroll?null:adjusted(d).incentive;
     return {id:d.id,name:payroll?b.contact:b.agent||"Unassigned",ref:d.number,state:d.state,
       period:payroll?b.period||"":b.contact,amounts:c?[c.earned,c.remaining]:[b.gross??0,b.deductions??0,d.total]};
   });
 const headings=["Reference","Employee",payroll?"Month":"Customer","Status",...(payroll?["Gross","Deductions","Net"]:["Earned","Remaining"])];
 return <section className="panel"><h2>{payroll?"Payroll register":"Invoice commissions"}</h2>
 <button type="button" aria-pressed={sample} onClick={()=>{toggle(!sample);period("");who("");set("NGN");}}>{sample?"Return to records":"View sample records"}</button>
 {sample&&<p role="status">Sample statement · December 2026 · Excluded from your accounts and payments.</p>}
 <div className="fields">
 {payroll&&<label>Pay month<input type="month" value={month} onChange={e=>period(e.target.value)}/></label>}
 <label>Employee<select value={employee} onChange={e=>who(e.target.value)}><option value="">All employees</option>
 {(sample?examples.map(r=>({id:r.id,full_name:r.name})):data.employees).map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
 <label>Currency<select value={currency} onChange={e=>set(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select></label></div>
 {!payroll&&<p>Set the salesperson and commission percentage on an <a href="/business/books?view=Sales&new=invoice">invoice</a>. Earned commission reflects recorded payments.</p>}
 {!rows.length?<p>No matching records.</p>:<>
 <div className="overflow-x-auto"><table><thead><tr>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead>
 <tbody>{rows.map(r=><tr key={r.id}><td>{open&&!sample?<button type="button" onClick={()=>open(r.id)}>{r.ref}</button>:r.ref}</td><td>{r.name}</td><td>{r.period}</td><td>{r.state}</td>
 {r.amounts.map((v,i)=><td key={i}>{money(v,currency)}</td>)}</tr>)}</tbody></table></div>
 <button type="button" onClick={()=>download((sample?"sample-":"")+(payroll?"payroll-":"commissions-")+currency,csv([["Source","Currency",...headings],...rows.map(r=>[sample?"Sample":"Records",currency,r.ref,r.name,r.period,r.state,...r.amounts.map(v=>(v/100).toFixed(2))])]))}>Download statement</button></>}
 </section>;
}
