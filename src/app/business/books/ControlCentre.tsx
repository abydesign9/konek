import {compareStatement} from "@/lib/books/journal";
import {useState} from "react";
import {cashier,today,type Desk} from "@/lib/books/model";
import {minor,money,currencies} from "@/lib/books/math";
import {paymentRights} from "@/lib/books/routing";
import {saveReport} from "@/lib/books/presentation";
import {csv} from "@/lib/books/report";
import {growth,workbook,units,groups,alerts,reconciliation,insights,range,previous,breakdowns,periods,type Filter} from "@/lib/books/intelligence";
import {Field,Select,type Run} from "./Compose";
import {formValues} from "./Operations";
import {download,Stats} from "./PeoplePayments";

type Props={data:Desk;run:Run;navigate:(tab:string)=>void;open:(id:string)=>void};
function PaymentAccess({data,run}:Pick<Props,"data"|"run">){
 const o=data.operations!.oversight!;
 return <details className="panel"><summary>Team payment permissions</summary>
 <p>Choose which actions a finance member or approver may keep. A profile cannot grant rights beyond the member’s role. Other business tools keep their existing permissions.</p>
 <form className="entry" onSubmit={e=>{const f=formValues(e);void run({action:"paymentProfile",name:f.name,permissions:Object.keys(paymentRights).filter(k=>f[k])});}}>
  <Field label="New profile name" name="name" max={60} required/>
  <div className="fields">{Object.entries(paymentRights).map(([value,label])=><label key={value}><input type="checkbox" name={value}/> {label}</label>)}</div>
  <button>Create profile</button>
 </form>
 {o.profiles?.map(p=><div className="entry" key={p.id}><strong>{p.name}</strong><p>{p.permissions.map(k=>paymentRights[k as keyof typeof paymentRights]).join(" · ")||"All listed actions blocked"}</p></div>)}
 {!o.members?.length&&<p>No eligible team members.</p>}
 {o.members?.map(m=><form key={m.id+m.version} className="entry" onSubmit={e=>{const f=formValues(e);void run({action:"assignPaymentProfile",id:m.id,version:m.version,profile:f.profile||null,reason:f.reason});}}>
  <b>{m.name} · {m.role}</b>
  <div className="fields"><label>Allowed actions<select name="profile" defaultValue={m.profile||""}><option value="">Existing role permissions</option>
  {o.profiles?.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
  <Field name="reason" label="Reason for access change" max={240} required/></div>
  <button className="primary">Save permissions</button>
 </form>)}</details>;
}
function Organisation({data,run}:Props){
 const ops=data.operations!,list=ops.oversight!.units,owner=data.role==="owner";
 const manager=(id="")=><label>Responsible employee<select name="manager" defaultValue={id}><option value="">Unassigned</option>
 {ops.workers.filter(x=>x.status==="active"&&x.state==="active").map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>;
 return <><Stats items={units.map(k=>[k,list.filter(x=>!x.archived&&x.kind===k).length,"Active"])}/>
 {owner&&<PaymentAccess data={data} run={run}/>}
 {owner&&<details className="panel"><summary>Add a business unit</summary>
 <form onSubmit={e=>void run({...formValues(e),action:"saveUnit"})}><div className="fields"><Select label="Type" name="kind" values={units}/>
 <Field name="name" label="Name" required max={80}/>{manager()}</div><button className="primary">Create unit</button></form></details>}
 <section className="panel"><h2>Organisation directory</h2><p className="muted">Assigning a manager does not grant account access. Archived names stay on existing records.</p>
 {!list.length&&<p>No units recorded yet.</p>}
 {list.map(x=><div key={x.id} className="entry"><div className="row"><div><strong>{x.name}</strong><p>{x.kind} · {x.archived?"Archived":"Active"}</p></div>
 {x.manager&&<span>{ops.workers.find(w=>w.id===x.manager)?.full_name||data.employees.find(w=>w.id===x.manager)?.full_name||"Assigned"}</span>}</div>
 {x.kind==="Branch"&&!x.archived&&<BranchPreferences data={data} run={run} id={x.id}/>}
 {owner&&<details><summary>Edit assignment</summary><form onSubmit={e=>{const f=formValues(e);void run({action:"saveUnit",id:x.id,archived:!!f.archived,manager:f.manager,version:x.version});}}>
 <div className="fields">{manager(x.manager||"")}<label><input name="archived" type="checkbox" defaultChecked={x.archived}/> Archive</label></div><button>Save changes</button></form></details>}</div>)}</section></>;
}
function BranchPreferences({data,run,id}:{data:Desk;run:Run;id:string}){
 const o=data.operations!.oversight!,pref=o.views?.find(v=>v.branch===id);
 return <details><summary>My branch preferences</summary><form onSubmit={e=>{
   const f=formValues(e);
   void run({action:"branchView",branch:id,layout:f.layout,version:pref?.version||0,muted:groups.filter(g=>!f[g])});
 }}>
 <p>Applies to your branch report and alerts attached to this branch. Other records follow your inbox preferences.</p>
 <Select name="layout" label="Report layout" values={["List","Grid"]} value={pref?.layout||"List"}/>
 <div className="bar">{groups.map(k=><label key={k}><input name={k} type="checkbox" defaultChecked={!(pref||o.inbox).muted.includes(k)}/> {k}</label>)}</div>
 <button>Save branch preferences</button></form></details>;
}
function Inbox({data,run,navigate}:Props){
 const [filter,set]=useState("Unread"),prefs=data.operations!.oversight!.inbox,all=alerts(data);
 const previous=(data.operations!.oversight!.history||[]).filter(h=>!all.some(x=>x.id===h.event));
 const viewed=all.filter(x=>filter==="All"||!x.read);
 const save=(seen:string[],muted=prefs.muted)=>void run({action:"inbox",revision:prefs.revision,muted,seen:[...new Set(seen)].slice(-1000)});
 return <><div className="rv-actions my-4">{["Unread","All"].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>set(f)}>{f}</button>)}
 <button disabled={!all.some(x=>!x.read)} onClick={()=>save([...prefs.seen,...all.map(x=>x.id)])}>Mark all read</button></div>
 {!!previous.length&&<details className="panel"><summary>Previously read · {previous.length}</summary>
 {previous.map(h=><p key={h.event}>{h.read_at.slice(0,10)} · {h.category} · {h.label}</p>)}</details>}
 <details className="panel"><summary>Notification preferences</summary>
 <p>Choose which in-app alerts to show here. No email or SMS is sent.</p>
 <form onSubmit={e=>{const f=formValues(e);save(prefs.seen,groups.filter(k=>!f[k]));}}>
 <div className="bar">{groups.map(k=><label key={k}><input name={k} type="checkbox" defaultChecked={!prefs.muted.includes(k)}/> {k}</label>)}</div>
 <button>Save preferences</button></form></details><section className="panel"><h2>Business notifications</h2>
 {!viewed.length&&<p>No notifications in this view.</p>}
 {viewed.map(x=><div key={x.id} className="entry row"><div><small>{x.group} · {x.read?"Read":"Unread"}</small><p>{x.title}</p></div>
 <button onClick={()=>navigate(x.view)}>Open {x.view.toLowerCase()}</button>
 <button onClick={()=>save(x.read?prefs.seen.filter(k=>k!==x.id):[...prefs.seen,x.id])}>{x.read?"Mark unread":"Mark read"}</button></div>)}</section></>;
}
function Reconcile({data,run,navigate}:Props){
 const [status,set]=useState("All"),ops=data.operations!,rows=reconciliation(data);
 const list=rows.filter(x=>status==="All"||x.status===status||x.last?.status===status);
 const unresolved=[...ops.plans,...ops.people?.transfers||[]].filter(x=>["failed","pending"].includes(x.state));
 if(!data.lab)return <div className="panel">Statement tests require the isolated workspace.</div>;
 return <><Stats items={[["Matched",rows.filter(x=>x.status==="Matched").length,"By currency and reference"],["To review",rows.filter(x=>x.status!=="Matched"&&!x.last).length,"Statement differences"],
 ["Pending",unresolved.filter(p=>p.state==="pending").length,"Awaiting confirmation"],["Investigating",rows.filter(x=>x.last?.status==="Requires investigation").length,"Open exceptions"]]}/>
 <details className="panel"><summary>Test payment exceptions ({unresolved.length})</summary>
 {unresolved.map(x=>{
   const d="document" in x?data.documents.find(d=>d.id===x.document):null;
   const view=d?d.kind==="payroll"?"Payroll":d.kind==="expense"?"Expenses":"Purchases":"Bulk payments";
   return <div key={x.id} className="row entry"><strong>{"reference" in x?x.reference:d?.number}</strong><span>{x.method} · {x.state}</span><button onClick={()=>navigate(view)}>Open {view}</button></div>;
 })}</details>
 {cashier(data.role)&&<details className="panel"><summary>Record a simulated statement line</summary>
 <form onSubmit={e=>{const f=formValues(e);void run({...f,amount:minor(f.amount),action:"statementLine"});}}><div className="fields">
 <Field name="reference" label="Original payment reference" max={100} required/><Select name="direction" label="Direction" values={["In","Out"]}/>
 <Field name="day" type="date" label="Date" value={today()} required/><Select name="currency" label="Currency" values={currencies}/>
 <Field name="amount" label="Amount" type="money" required/></div><button className="primary">Compare with books</button></form></details>}
 <section className="panel"><div className="row"><h2>Statement review</h2><div className="bar"><select aria-label="Match status" value={status} onChange={e=>set(e.target.value)}>
 {["All","Matched","Unmatched","Partially matched","Duplicate","Reversed","Requires investigation","Resolved"].map(x=><option key={x}>{x}</option>)}</select>
 <button onClick={()=>download("reconciliation",csv([["Date","Reference","Direction","Currency","Statement","Book amount","Match","Review","Reason"],
 ...list.map(({line:l,status,last,observed})=>[l.day,l.reference,l.direction,l.currency,l.amount/100,observed===null?"":observed/100,status,last?.status||"",last?.reason||""])]))}>Export CSV</button></div></div>
 <p>Independent reviews keep the original comparison. They never change a balance or a payment outcome.</p>
 {!list.length&&<p className="entry">No matching lines.</p>}
 {list.map(({line:x,status,last,observed})=><div className="entry" key={x.id}><div className="row"><div><strong>{x.reference}</strong><p>{x.day} · {x.direction} · Books {observed===null?"—":money(observed,x.currency)}</p></div>
 <strong>{money(x.amount,x.currency)}</strong><span className="pill" data-outcome={status}>{status}</span></div>
 {last&&<details><summary>{last.status}</summary>{ops.oversight!.exceptions.filter(r=>r.line===x.id).map(r=><p key={r.version}>{r.created_at.slice(0,10)} · {r.status} · {r.reason}</p>)}</details>}
 {x.actor!==data.actor&&(status!=="Matched"||!!last)&&<form className="bar" onSubmit={e=>{const f=formValues(e);void run({action:"resolveException",id:x.id,version:last?.version||0,reason:f.reason,
 status:last?.status==="Requires investigation"?"Resolved":"Requires investigation"});}}><Field name="reason" label="Review evidence" required/><button>{last?.status==="Requires investigation"?"Resolve review":"Investigate"}</button></form>}
 </div>)}</section></>;
}
const views=["Profitability","Cash flow","Ageing","Sales","Purchases","Workforce","Stock"];
function Reports({data,open}:Props){
 const [period,select]=useState(periods[1]),[view,viewAs]=useState(views[0]),[by,group]=useState("Customer"),[focus,drill]=useState("");
 const [f,set]=useState<Filter>({...range(period),currency:"NGN",department:"",employee:"",branch:"",contact:""});
 const valid=!!f.start&&!!f.end&&f.start<=f.end&&f.start>="2000-01-01"&&f.end<="2099-12-31";
 const update=(fields:Partial<Filter>)=>{set({...f,...fields});drill("");};
 const filter=(key:keyof Filter,label:string,options:[string,string][])=> <label>{label}<select value={f[key]} onChange={e=>update({[key]:e.target.value})}>
 {key!=="currency"&&<option value="">All</option>}{options.map(([v,name])=><option key={v} value={v}>{name}</option>)}</select></label>;
 const options=(k:"branch"|"department")=>Array.from(new Set(data.documents.flatMap(d=>k==="branch"?[d.branch]:d.body.allocations?.map(x=>x.name)||[d.body.department]).filter((v):v is string=>!!v))).sort().map((v):[string,string]=>[v,v]);
 const controls=<><div className="rv-actions my-4 no-print">{views.map(v=><button key={v} aria-pressed={view===v} onClick={()=>{viewAs(v);drill("");}}>{v}</button>)}</div>
 <details className="panel no-print"><summary>{period} · {f.start} – {f.end} · {f.currency} · Filters</summary>
 <div className="fields"><label>Period<select value={period} onChange={e=>{select(e.target.value);if(e.target.value!=="Custom")update(range(e.target.value));}}>{periods.map(k=><option key={k}>{k}</option>)}</select></label>
 {(["start","end"] as const).map(k=><label key={k}>{k==="start"?"From":"To"}<input type="date" value={f[k]} onChange={e=>{select("Custom");update({[k]:e.target.value});}}/></label>)}
 {filter("currency","Currency",currencies.map(c=>[c,c]))}{filter("branch","Branch",options("branch"))}{filter("department","Department",options("department"))}
 {filter("contact","Customer or supplier",data.contacts.map(x=>[x.id,x.name]))}{filter("employee","Employee",data.employees.map(x=>[x.id,x.full_name]))}</div></details></>;
 if(!valid)return <>{controls}<p role="alert">Choose a valid period from 2000 to 2099.</p></>;
 const unit=data.operations?.oversight?.units.find(x=>x.kind==="Branch"&&x.name===f.branch&&!x.archived);
 const grid=unit&&data.operations?.oversight?.views?.find(v=>v.branch===unit.id)?.layout==="Grid";
 const compare=previous(f.start,f.end),s=insights(data,f),prior=insights(data,{...f,...compare}),t=s.totals;
 const fmt=(v:number)=>money(v,f.currency).replace(/\.00$/,""),delta=(a:number,z:number)=>fmt(a-z)+" vs previous";
 const grouped=s.breakdown(by);
 const aging=s.aging("invoice"),bills=s.aging("bill");
 const stock=data.items.filter(i=>i.currency===f.currency&&i.kind==="stock"&&!i.archived);
 const docs=view==="Workforce"?s.docs.filter(d=>d.kind==="payroll"||d.body.claim):view==="Sales"?s.docs.filter(d=>d.kind==="invoice"||d.kind==="quote"):
 view==="Purchases"?s.docs.filter(d=>d.kind==="bill"||d.kind==="purchase"):view==="Ageing"?s.docs.filter(d=>["invoice","bill"].includes(d.kind)&&d.state==="issued"&&d.total>d.paid+(d.credited||0)):
 focus?grouped.find(g=>g.label===focus)?.docs||[]:s.docs;
 const buckets=["Current","1–30 days","31–60 days","61–90 days","Over 90 days"];
 const details:(string|number)[][]=view==="Cash flow"?[["Date","Reference","Type","Document","Amount"],...s.flows.map(x=>[x.day.slice(0,10),x.reference,x.kind,x.d.number,x.amount/100])]:
 view==="Stock"?[["SKU","Item","On hand","Reserved","Available","Valuation"],...stock.map(x=>[x.sku,x.name,x.quantity,x.reserved,x.quantity-x.reserved,x.valuation/100])]:
 [["Issued","Number","Type","Status","Name","Amount","Paid","Credit"],...docs.map(d=>[d.issued,d.number,d.kind,d.state,d.body.contact,d.total/100,d.paid/100,(d.credited||0)/100])];
 const exportRows:(string|number)[][]=[[data.brand,view,f.currency],...(view==="Stock"?[["Current stock",today()]]:[[f.start,f.end,f.branch,f.department,data.contacts.find(x=>x.id===f.contact)?.name||"",data.employees.find(x=>x.id===f.employee)?.full_name||""],
 ["Period","Delivered sales","Gross profit","Contribution","Net cash"],["Selected",t.netSales/100,t.gross/100,t.contribution/100,s.cash/100],
 ["Prior",prior.totals.netSales/100,prior.totals.gross/100,prior.totals.contribution/100,prior.cash/100],
 ["Prior dates",compare.start,compare.end],["Contribution change",growth(t.contribution,prior.totals.contribution),"Invoices to check for costs",s.missing],["Operating expenses",t.expenses/100,"Commission",t.commission/100]]),
 ...(view==="Ageing"?[["Age","Receivable","Payable"],...buckets.map((k,i)=>[k,aging[i]/100,bills[i]/100])]:[]),
 ...(view==="Profitability"?[[by,"Amount"],...grouped.map(x=>[x.label,x.amount/100]),["Underlying records",focus||"All"]]:[]),...details];
 return <>{controls}<div className="rv-print-data printable">
 <table><caption>{data.brand} · {view} · {f.currency}</caption><tbody>{exportRows.map((r,i)=><tr key={i}>{r.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table>
 </div><div className="rv-report-print"><div className="row"><div><h2>{view}</h2>
 <p>{view==="Stock"?"Current company inventory · Currency filter only":f.start+" – "+f.end+" · "+f.currency+" · Compared with "+compare.start+" – "+compare.end}</p></div>
 <div className="rv-actions no-print"><button onClick={()=>download("business-report",csv(exportRows))}>Export CSV</button><button onClick={()=>download("business-report",workbook(exportRows),true)}>Excel XML</button><button onClick={()=>saveReport(exportRows,"document")}>Document (HTML)</button><button onClick={()=>saveReport(exportRows,"slides")}>Slides (HTML)</button><button onClick={()=>window.print()}>Print / PDF</button></div></div>
 {view!=="Stock"&&<Stats items={[["Delivered sales",fmt(t.netSales),delta(t.netSales,prior.totals.netSales)],["Gross profit",fmt(t.gross),delta(t.gross,prior.totals.gross)],
 ["Contribution",fmt(t.contribution),growth(t.contribution,prior.totals.contribution)],["Net cash",fmt(s.cash),delta(s.cash,prior.cash)]]}/>}
 {view==="Profitability"&&s.missing>0&&<p className="rv-cost-note">Estimated margin · Check costs for {s.missing} delivered {s.missing===1?"invoice":"invoices"} without a linked expense, bill or stock cost.</p>}
 {view==="Profitability"&&<section className="panel"><div className="row"><h2>Performance by {by.toLowerCase()}</h2>
 <div className="bar"><select aria-label="Breakdown" value={by} onChange={e=>{group(e.target.value);drill("");}}>{breakdowns.map(v=><option key={v}>{v}</option>)}</select></div></div>
 <p className="muted">{by==="Supplier"?"Issued supplier bills":by==="Department"||by==="Expense category"?"Issued expenses":by==="Product"||by==="Service"?"Net line sales, excluding fees and delivery":"Delivered sales before tax"} · Select a row to inspect the documents.</p>
 {!grouped.length&&<p className="entry">No records for this selection.</p>}
 {grouped.map(x=><button className="rv-rank" key={x.label} onClick={()=>drill(focus===x.label?"":x.label)}><span>{x.label}</span>
 <span className="rv-track"><span style={{width:(100*x.amount/Math.max(1,grouped[0].amount))+"%"}}/></span><strong>{fmt(x.amount)}</strong></button>)}
 <p>Current document outcomes by issue or expense date. Contribution excludes unposted payroll and simulated transfers.</p></section>}
 {view==="Ageing"&&<section className="panel"><h2>Current balances by due date</h2><p>Receivables and supplier bills issued during the selection, aged as of {today()}.</p>{buckets.map((k,i)=>
 <div key={k} className="entry row"><strong>{k}</strong><span>Receivable {fmt(aging[i])}</span><span>Payable {fmt(bills[i])}</span></div>)}</section>}
 {view==="Sales"&&<div className="panel">{s.converted} of {s.quotes.length} quotations converted · {fmt(t.received)} collected on selected invoices · {fmt(t.receivable)} outstanding</div>}
 <section className="panel"><h2>{view==="Cash flow"?"Dated payments, reversals and refunds":view==="Stock"?"On hand and reserved":focus||"Underlying records"}</h2>
 {details.length===1&&<p>No records in this selection.</p>}
 {view==="Cash flow"?s.flows.map((x,i)=><div key={i} className="entry row"><button onClick={()=>open(x.d.id)}>{x.d.number}</button><span>{x.day.slice(0,10)} · {x.kind} · {x.reference}</span><strong>{fmt(x.amount)}</strong></div>):
 view==="Stock"?stock.map(x=><div className="entry row" key={x.id}><button onClick={()=>open(x.id)}>{x.name}</button><span>{x.quantity} on hand · {x.reserved} reserved</span><strong>{fmt(x.valuation)}</strong></div>):
 <div className={grid?"rv-record-grid":""}>{docs.map(d=><div key={d.id} className="entry row"><button onClick={()=>open(d.id)}>{d.number}</button><span>{d.issued} · {d.body.contact} · {d.state}</span><strong>{fmt(d.total)}</strong></div>)}</div>}</section></div></>;
}
export const controlTabs=["Analytics","Organisation","Reconciliation","Notifications"];
export function ControlCentre(props:Props&{tab:string}){
 if(props.tab==="Reconciliation"&&!props.data.lab)return <Statement data={props.data}/>;
 if(!props.data.operations?.oversight)return <p>Refresh your business records.</p>;
 return <div className="rv-settle">{props.tab==="Analytics"?<Reports {...props}/>:props.tab==="Organisation"?<Organisation {...props}/>:
  props.tab==="Notifications"?<Inbox {...props}/>:<><Statement data={props.data}/><Reconcile {...props}/></>}</div>;
}

function Statement({data}:{data:Desk}){
 const [input,set]=useState(""),[from,start]=useState(""),[to,end]=useState(""),[error,warn]=useState("");
 const [rows,show]=useState<ReturnType<typeof compareStatement>>([]);
 function run(){
   warn("");show([]);
   if(!from||to<from||!input.trim())return warn("Choose a period and paste the statement.");
   const lines=input.trim().split(/\r?\n/).map(s=>s.split(/[,\t]/).map(x=>x.trim()));
   if(lines.length>5000)return warn("Use up to 5,000 rows at a time.");
   const statement=[];
   for(const [i,line] of lines.entries()){
     const [day,reference,currency,value]=line;
     const amount=minor((value||"").replace(/^-/,""));
     if(line.length!==4||!reference||!currencies.includes(currency)||amount<=0||day<from||day>to||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)return warn("Check row "+(i+1)+", including its date and amount.");
     statement.push({day,reference,currency,amount:value.startsWith("-")?-amount:amount});
   }
   const docs=new Map(data.documents.map(d=>[d.id,d]));
   const records=data.payments.flatMap(p=>{
     const d=docs.get(p.document);
     return d?[{day:p.created_at.slice(0,10),reference:p.reference,currency:d.currency,amount:d.kind==="invoice"?p.amount:-p.amount,reversed:!!p.reversed_at}]:[];
   });
   for(const r of data.refunds){
     const doc=docs.get(r.document);
     if(doc)records.push({day:r.created_at.slice(0,10),reference:r.reference,currency:doc.currency,amount:-r.amount,reversed:false});
   }
   show(compareStatement(statement,records.filter(x=>x.day>=from&&x.day<=to)));
 }
 return <section className="panel"><h2>Statement reconciliation</h2>
 <p>Compare recorded payments and refunds across all currencies for the period. Use UTC dates and negative amounts for outflows. This comparison stays on your device.</p>
 <div className="fields"><label>From<input type="date" value={from} onChange={e=>{start(e.target.value);show([]);}}/></label>
 <label>Through<input type="date" value={to} onChange={e=>{end(e.target.value);show([]);}}/></label></div>
 <label>Paste date, reference, currency, signed amount without headers<textarea rows={5} maxLength={500000} placeholder="2026-12-01,INV-100,NGN,1500.00" value={input} onChange={e=>{set(e.target.value);show([]);}}/></label>
 <button className="primary" onClick={run}>Compare records</button>{error&&<p role="alert">{error}</p>}
 {!!rows.length&&<><div className="row"><h3>{rows.filter(r=>r.status!=="Matched").length} exceptions · {rows.length} rows</h3>
 <button onClick={()=>download("statement-review",csv([["Day","Reference","Currency","Statement","Book","Result"],...rows.map(r=>[r.day,r.reference,r.currency,r.amount/100,r.book===undefined?"":r.book/100,r.status])]))}>Export comparison</button></div>
 {rows.slice(0,100).map((r,i)=><div className="entry row" key={i}><b>{r.reference}</b><span>{r.day} · {money(r.amount,r.currency)}</span><strong>{r.status}</strong></div>)}
 {rows.length>100&&<p>Showing 100 rows. Export to review all results.</p>}</>}
 </section>;
}
