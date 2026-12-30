"use client";
import {Ledger} from "@/app/business/Finance";
import {Register} from "./PeoplePayments";
import {controlTabs,ControlCentre} from "./ControlCentre";
import {PeoplePayments} from "./PeoplePayments";
const paymentTabs=["Commissions","Bulk payments","Approvals"];
const restricted=(view:string)=>view==="Payroll"||view==="Reconciliation"||paymentTabs.includes(view);
import {Layouts} from "./Layouts";
import {useRouter,useSearchParams} from "next/navigation";
import {useEffect,useRef,useState} from "react";
import {BusinessShell} from "@/components/BusinessShell";
import {businessFetch} from "@/lib/business/scopedFetch";
import {type Desk,editor,cashier,reviewer,status} from "@/lib/books/model";
import {currencies,money} from "@/lib/books/math";
import {Workforce} from "./Workforce";
import {Inventory,Supplier,Budgets,Projects} from "./Operations";
import {Review} from "./Review";
import {report,csv} from "@/lib/books/report";
import {Compose,names,type Run} from "./Compose";
import {CustomerRecords} from "./CustomerRecords";
import {Import} from "./Import";
import {ContactFiles,CustomerActivity} from "./Contacts";
import {needsStock,openByContact} from "@/lib/books/directoryReview";
import {duePeriod,linkedInvoice} from "@/lib/books/collectionsDue";
import {today as reportDay} from "@/lib/books/model";
import {outstanding} from "@/lib/books/balances";
import Document from "./Document";

const tabs:Record<string,string[]>={Ledger:[],Summary:["invoice","expense"],Sales:["quote","order","invoice"],Contacts:["customer","supplier"],Inventory:["item"],Purchases:["purchase"],Expenses:["expense"],Payroll:["payroll"],Commissions:[],"Bulk payments":[],Approvals:[],Analytics:[],Organisation:[],Reconciliation:[],Notifications:[],Reports:[],Activity:[],Preferences:["settings"]};
const kinds:Record<string,string[]>={Sales:["quote","order","invoice"],Purchases:["purchase","bill"],Expenses:["expense"],Payroll:["payroll"]};
const metrics={invoiced:"Invoiced",received:"Payments received",receivable:"Outstanding",overdue:"Overdue",credits:"Net credit notes",payable:"To pay",paidOut:"Payments made",cash:"Net recorded cash flow",netSales:"Delivered sales before tax",stockCost:"Stock cost",billCost:"Non-stock bills",direct:"Delivery and direct expenses",gross:"Gross profit",expenses:"Expenses incl. direct costs",commission:"Earned commission on deliveries",contribution:"Contribution before payroll"};
async function request(init:RequestInit={}){
 const res=await businessFetch("/api/business/books",{...init,signal:AbortSignal.timeout(18000)});
 const json=await res.json();
 if(!res.ok)throw Object.assign(new Error(json.error||"Check access and try again."),{status:res.status});
 return json;
}
function download(rows:(string|number)[][]){
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv(rows)],{type:"text/csv;charset=utf-8"}));a.download="konek-business.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export default function Books(){
 const route=useSearchParams().toString(),router=useRouter();
 const applied=useRef<string | undefined>(undefined);
 function updateRoute(view:string,kind="",layouts=false){
   const params=new URLSearchParams({view});
   if(kind)params.set("kind",kind);
   if(layouts)params.set("layouts","1");
   if(view==="Sales"||view==="Reports")params.set("currency",currency);
   router.replace("/business/books?"+params,{scroll:false});
 }
 const [period,pickPeriod]=useState(""),[offerId,pickOffer]=useState("");
 const [docStatus,matchStatus]=useState("");
 const toPayment=useRef(false);
 const [category,restrict]=useState(""),[gallery,display]=useState(false),[layout,selectLayout]=useState("");
 const [data,set]=useState<Desk>(),[error,warn]=useState(""),[busy,lock]=useState(false),[refresh,reload]=useState(0);
 const [tab,switchTab]=useState("Summary"),[form,compose]=useState(""),[id,open]=useState(""),[query,search]=useState(""),[limit,more]=useState(20);
 const [currency,choose]=useState("NGN"),[project,job]=useState(""),[branch,site]=useState("");
 const [saved,recordSaved]=useState("");
 const [link,share]=useState("");
 const [filter,filterBy]=useState("All");
 const retry=useRef({body:"",key:""}),pending=useRef(false);
 useEffect(()=>{let alive=true;request().then(x=>{if(alive){warn("");set(x);}}).catch(e=>{if(alive)warn(e.status?e.message:"Could not load your records.");});return ()=>{alive=false;};},[refresh]);
 useEffect(()=>{
   if(toPayment.current&&id&&data){
     toPayment.current=false;
     document.getElementById("external-payment")?.focus();
   }
 },[id,data]);
 const role=data?.role,plan=data?.plan;
 useEffect(()=>{
   if(!role)return;
   const signature=JSON.stringify([route,role,plan]);
   // A refresh after a write must retain the newly opened document or private link.
   if(applied.current===signature)return;
   applied.current=signature;
   matchStatus("");
   const params=new URLSearchParams(route),view=params.get("view")||"Summary",kind=params.get("kind")||"",create=params.get("new")||"";
   const allowed=Object.hasOwn(tabs,view)&&(!restricted(view)||reviewer(role))&&(view!=="Preferences"||role==="owner");
   const next=allowed?view:"Summary";
   const requested=next==="Sales"&&kind==="invoice"&&!create?params.get("invoice"):null;
   const linked=requested&&data?linkedInvoice(data.documents,params):undefined;
   switchTab(next);share("");open(linked??"");search("");site(params.get("branch")||"");job("");more(20);selectLayout("");
   restrict(next==="Sales"&&kinds.Sales.includes(kind)?kind:"");
   filterBy(next==="Contacts"&&kind==="supplier"?"supplier":"All");
   display(next==="Sales"&&params.get("layouts")==="1");
   compose(plan==="standard"&&editor(role)&&tabs[next].includes(create)&&(create!=="payroll"||cashier(role))?create:"");
   const code=params.get("currency")||"NGN";choose(currencies.includes(code)?code:"NGN");
 },[route,role,plan,data]);
 const run:Run=async input=>{
  if(pending.current)return;
  pending.current=true;lock(true);warn("");recordSaved("");
  const body=JSON.stringify(input);
  if(body!==retry.current.body)retry.current={body,key:crypto.randomUUID()};
  try{
   const result=await request({method:"POST",body,headers:{"Content-Type":"application/json","Idempotency-Key":retry.current.key}});
   share(result.token?location.origin+(input.action==="requestInvoice"?"/review-invoice#":"/review-quote#")+result.token:"");
   compose("");selectLayout("");open(["testDelivery","testSubscription","sandboxPlan"].includes(String(input.action))?"":input.action==="addEvidence"&&["project","employee"].includes(String(input.kind))?"":result.id);set(undefined);retry.current.body="";
   const refreshed:Desk=await request();
   set(refreshed);
   if(["saveDraft","invoice","quote","reviseQuote","saveExpenseDraft","order","expense","replaceInvoice"].includes(String(input.action))&&
     refreshed.documents.some(doc=>doc.id===result.id))recordSaved(result.id);
   window.scrollTo(0,0);
  }catch(e){
   const err=e as {status:number;message:string};
   if(err.status===401||err.status===403&&/role|active verified|paused|workspace/i.test(err.message)){set(undefined);compose("");}
   if(input.action==="generate"&&err.status===400){
     try{set(await request());}catch{set(undefined);}
   }
   warn(err.status?err.message:"Connection interrupted. Check activity before creating another record.");window.scrollTo(0,0);
  }finally{pending.current=false;lock(false);}
 };
 function navigate(t:string){
   if(form&&!confirm("Discard this form?"))return;
   recordSaved("");updateRoute(t);display(false);restrict("");selectLayout("");share("");switchTab(t);compose("");open("");search("");filterBy("All");more(20);warn("");site("");job("");
 }
 function content(a:Desk){
  const p=a.payments.find(x=>x.id===id),d=a.documents.find(x=>x.id===(p?.document||id)),c=a.contacts.find(x=>x.id===id),item=a.items.find(x=>x.id===id);
  const plans=a.sandboxPlan?.catalogue,inbox=a.sandboxPlan?.inbox;
  const selectedOffer=plans?.offers.find(o=>o.revision===Number(offerId));
  const charge=selectedOffer&&(period==="monthly"||period==="annual")?selectedOffer.terms[period]:undefined;
  const edit=a.plan==="standard"&&editor(a.role),summary=tab==="Summary",reports=tab==="Reports",details=d||c||item;
  const match=(s:string)=>s.toLowerCase().includes(query.trim().toLowerCase());
  const aliases=new Set(c?a.contacts.filter(x=>x.merged_into===c.id).map(x=>x.id):[]);
 const paramsFromDashboard=new URLSearchParams(route);
 const scoped=paramsFromDashboard.has("branch")&&paramsFromDashboard.get("view")===tab;
 const day=reportDay();
 const task=scoped?paramsFromDashboard.get("task"):"";
  const candidates=a.documents.filter(x=>c?x.contact===c.id||aliases.has(x.contact):item?x.body.lines.some(l=>l.item===item.id):(!kinds[tab]||kinds[tab].includes(x.kind))&&(!category||x.kind===category)&&(!scoped||reports||(x.currency===currency&&(!branch||branch===x.branch)&&(!task||(x.kind==="invoice"&&x.state==="issued"&&(
    task==="Disputed"?x.disputed:task==="Partly delivered"?x.delivery==="partial"&&!a.operations?.oversight?.closures?.some(c=>c.document===x.id):duePeriod(x.due,day)===task&&outstanding(x)>0
  )))))&&(!reports||x.currency===currency&&(!project||project===x.project)&&(!branch||branch===x.branch))&&match([x.number,x.body.contact,x.project,x.branch,x.body.reference,x.body.milestone?.label,x.body.quotation,x.body.customerOrder,status(x)].join(" ")));
  const docs=c||item||tab!=="Sales"||!docStatus?candidates:candidates.filter(x=>status(x)===docStatus);
  const invoices=tab==="Sales"&&category==="invoice";
  const payable=docs.filter(x=>x.kind==="invoice"&&x.state==="issued"&&!x.disputed&&outstanding(x)>0);
  const owed=tab==="Contacts"?openByContact(a.contacts,a.documents,day):undefined;
  const contacts=a.contacts.filter(x=>(filter==="Unpaid"?owed?.has(x.id):filter==="Late"?Array.from(owed?.get(x.id)?.values()??[]).some(v=>v.late>0):filter==="All"||(filter==="Archived"?x.archived:!x.archived&&(filter==="Active"||x.kind===filter)))&&match([x.name,x.kind,...Object.values(x.details)].join(" ")));
  const items=a.items.filter(x=>(tab!=="Inventory"||filter!=="Low stock"||needsStock(x))&&match([x.sku,x.name,x.details?.category,x.details?.barcode,...(x.details?.alternatives??[])].join(" ")));
  const stock=items.filter(x=>x.kind==="stock"),services=items.filter(x=>x.kind!=="stock");
  const byItem=new Map(items.map(x=>[x.id,x]));
  const movements=tab==="Inventory"?a.movements.filter(m=>byItem.has(m.item)):[];
  const receivable=a.documents.filter(x=>x.kind==="purchase"&&x.state==="approved"&&!x.closed_at&&x.delivery!=="received");
  const count=c||item?docs.length:tab==="Contacts"?contacts.length:tab==="Inventory"?items.length:docs.length;
  const statement=docs.filter(x=>x.currency===currency&&x.state==="issued");
  const numbers=report(a,currency,project,branch);
  const list=<>{scoped&&paramsFromDashboard.has("invoice")&&!linkedInvoice(a.documents,paramsFromDashboard)&&<p role="alert">This invoice is unavailable in this workspace. Check the register.</p>}{scoped&&!details&&<div className="row"><strong>{task||"Dashboard selection"} · {currency} · {branch||"All branches"}</strong><button onClick={()=>updateRoute(tab,category)}>Clear filters</button></div>}<div className="row"><h3>{summary&&!details?"Recent documents":"Documents"}</h3>
    {!details&&tab==="Sales"&&<select className="rv-status" aria-label="Document status" value={docStatus} onChange={e=>{matchStatus(e.target.value);more(20);}}>
     <option value="">All statuses</option>
     {Array.from(new Set(a.documents.filter(x=>category?x.kind===category:kinds.Sales.includes(x.kind)).map(status))).sort().map(s=><option key={s}>{s}</option>)}
    </select>}
    {docs.length>0&&<button onClick={()=>download([["Number","Party","Date","Due","Currency","Total","Net paid","Credited","Refunds included in credits","Outstanding","Status"],...docs.map(x=>[x.number,x.body.contact,x.issued,x.due,x.currency,(x.total/100).toFixed(2),(x.paid/100).toFixed(2),((x.credited??0)/100).toFixed(2),((x.refunded??0)/100).toFixed(2),x.state==="issued"?(outstanding(x)/100).toFixed(2):"",status(x)])])}>Export CSV</button>}</div>
    {docs.slice(0,limit).map(x=><div key={x.id} className="row entry rv-document"><div><button onClick={()=>open(x.id)}>{x.number}</button> {x.body.contact}<p className="muted">{x.body.milestone?.label||names[x.kind]} · {x.issued}</p>
      {x.kind==="invoice"&&x.state==="issued"&&outstanding(x)>0&&<p>{money(outstanding(x),x.currency)} outstanding · {x.due?(x.due<day?"Overdue since ":"Due ")+x.due:"No due date"}{x.disputed?" · In dispute":""}</p>}</div><strong>{money(x.total,x.currency)}</strong><span className="pill" data-status={status(x)}>{status(x)}</span></div>)}</>;
  return <>
  <div className="rv-head"><div><h1>{form==="invoice"?"New invoice":form==="settings"?"Document preferences":form&&names[form]?"New "+names[form].toLowerCase():gallery?"Choose a layout":tab==="Summary"?"Business books":category==="invoice"?"Invoices":category==="quote"?"Quotations":category==="order"?"Sales orders":tab==="Contacts"?filter==="supplier"?"Suppliers":"Customers":tab==="Sales"?"Sales":tab}</h1><p>{a.brand} · {a.role} · {a.lab?"Isolated test workspace":"External records only"}</p></div>
   <details className="rv-sections no-print"><summary>Sections</summary>
  <nav className="bar">{Object.keys(tabs).filter(t=>t==="Preferences"?a.role==="owner":!restricted(t)||reviewer(a.role)).map(t=><button key={t} aria-pressed={tab===t} onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");navigate(t);}}>{t}</button>)}</nav></details></div>
  {!form&&!details&&["Summary","Ledger","Sales","Purchases"].includes(tab)&&<nav className="bar no-print" aria-label="Books views">
    {["Summary","Ledger","Sales","Purchases"].map(x=><button key={x} className={tab===x?"primary":""} onClick={()=>navigate(x)}>{x==="Summary"?"Overview":x}</button>)}
  </nav>}
  {tab==="Ledger"&&!details&&reviewer(a.role)&&<><label>Currency<select value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label><Ledger key={currency} currency={currency} desk={a}/></>}
  {tab==="Ledger"&&!details&&<p className="panel">Document ledger · Select a reference for its details and payment history.</p>}
  {a.plan!=="standard"&&<p className="alert">Read only. You can still view and export records.</p>}
  {controlTabs.includes(tab)&&!details&&!form?<ControlCentre key={tab} tab={tab} data={a} run={run} navigate={navigate} open={open}/>:paymentTabs.includes(tab)?<PeoplePayments key={tab} tab={tab} data={a} run={run}/>:gallery&&!form&&!details?<><div className="rv-head mt-4"><p>Choose the printed design for a new business invoice.</p><button onClick={()=>{display(false);updateRoute("Sales","invoice");}}>Invoice register</button></div>
    {edit?<Layouts brand={a.brand} currency={currency} ink={a.preferences.ink} onChoose={label=>{display(false);selectLayout(label);compose("invoice");}}/>:<p>Editing access is required.</p>}</>:form?<Compose refresh={()=>reload(n=>n+1)} initialLayout={layout} selected={c} original={form==="replaceInvoice"||form==="editDraft"||form==="editExpenseDraft"||d?.kind==="quote"?d:undefined} replace={form==="replaceInvoice"} revise={form==="reviseQuote"} key={form} kind={form==="editExpenseDraft"?"expense":form==="reviseQuote"?"quote":form==="replaceInvoice"||form==="editDraft"?"invoice":form} data={a} run={run} busy={busy} cancel={()=>{selectLayout("");compose("");}}/>:details?<><button className="my-4" onClick={()=>{share("");open("");}}>← Back to {tab}</button>
  {link&&d?.shared&&!p&&<div className="panel no-print">
  <label>{d.kind==="invoice"?"Private invoice link":"Private quotation link"}<input value={link} readOnly onFocus={e=>e.target.select()}/></label>
  {link.split("#")[1]?.includes(".")&&<p className="alert">Guest simulation enabled. This link lets its holders run test payments and see each other’s test history. Keep it within the lab.</p>}
  <p>{d.kind==="invoice"?"Anyone with this link can see invoice items, the current balance and confirmed receipts.":"Anyone with this link can read the quotation terms and respond once."} The link includes customer order details, descriptions and the document footer. Share privately. A new link cancels the old one.</p>
  {d.kind==="invoice"&&d.body.email&&!link.split("#")[1]?.includes(".")&&<button className="primary" onClick={async()=>{
    if(!confirm("Email this private invoice to "+d.body.email+"?"))return;
    try{const result=await request({method:"POST",body:JSON.stringify({action:"emailInvoice",id:d.id,token:link.split("#")[1]})});alert(result.message);}
    catch{alert("Delivery was not confirmed. Check delivery settings and link expiry before retrying.");}
  }}>Email invoice</button>}
  <button onClick={()=>navigator.clipboard.writeText(link).then(()=>alert("Link copied.")).catch(()=>alert("Select the link and copy it manually."))}>Copy private link</button>
  </div>}
  {d?.kind==="expense"&&d.state==="draft"&&!p&&edit&&a.actor===d.author&&<div className="bar">
    <button onClick={()=>compose("editExpenseDraft")}>Resume expense draft</button>
    <button onClick={()=>{if(confirm("Discard this expense draft?"))void run({action:"discardExpenseDraft",id:d.id,revision:d.draft_revision});}}>Discard draft</button>
  </div>}
  {d?.kind==="invoice"&&d.state==="draft"&&!p&&edit&&<button onClick={()=>compose("editDraft")}>Edit draft</button>}
  {d?.kind==="invoice"&&!p&&edit&&cashier(a.role)&&d.state==="issued"&&!d.disputed&&d.delivery==="open"&&!d.source&&!d.series&&
   !d.repeat_state&&!d.body.stage&&!d.paid&&!d.credited&&!a.payments.some(x=>x.document===d.id)&&!a.credits.some(x=>x.document===d.id)&&
   a.contacts.some(x=>x.id===d.contact&&!x.archived)&&<button className="no-print" onClick={()=>compose("replaceInvoice")}>Replace invoice</button>}
  {d?.kind==="quote"&&edit&&<div className="bar no-print">
    <button onClick={()=>compose("quote")}>Duplicate quotation</button>
    {["draft","sent","rejected"].includes(d.state)&&!a.documents.some(x=>x.kind==="quote"&&x.source===d.id)&&
      <button onClick={()=>compose("reviseQuote")}>Revise quotation</button>}
  </div>}
  {d?<Document key={id} data={a} d={d} p={p} run={run} open={next=>{share("");open(next);}}/>:<>
  {c&&<div className="panel"><h2>{c.name}</h2>{c.kind} {c.archived&&"· Archived"}
  <p className="muted">Created {c.created_at.slice(0,10)} · ID {c.id}</p>
  {edit&&!c.archived&&<div className="bar"><button onClick={()=>compose(c.kind)}>Edit {c.kind}</button>
    {c.kind==="customer"&&<><button onClick={()=>compose("quote")}>New quotation</button><button onClick={()=>compose("invoice")}>New invoice</button></>}</div>}
  <div className="fields">{Object.entries(c.details).filter(([,v])=>v).map(([k,v])=><p key={k}><b className="capitalize">{k.replace(/([A-Z])/g," $1")}</b><br/>{v}</p>)}</div>
  {currencies.map(cur=>{const total=docs.filter(x=>x.currency===cur&&x.state==="issued").reduce((s,x)=>s+outstanding(x),0);return total?<p key={cur}>Outstanding · {money(total,cur)}</p>:null;})}
  <div className="bar"><label>Statement currency<select value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select></label><button disabled={!statement.length} onClick={()=>window.print()}>Print statement</button></div>
  {c.kind==="supplier"&&<Supplier data={a} contact={c} currency={currency} open={open} run={run}/>}
  <CustomerRecords key={c.id} data={a} c={c} run={run} open={open} refresh={()=>{set(undefined);reload(v=>v+1);}}/>
  {c.kind==="customer"&&<CustomerActivity data={a} id={c.id} currency={currency} open={open}/>}
  {statement.length>0&&<article className="printable sheet Classic"><h2>{a.brand} · Account statement</h2><p>{c.name} · {currency} · Through {new Date().toISOString().slice(0,10)}</p>
  <table><thead><tr><th>Number</th><th>Total</th><th>Net paid</th><th>Open</th></tr></thead><tbody>{statement.map(x=><tr key={x.id}><td>{x.number}<br/>{x.issued}</td><td>{money(x.total,currency)}{!!x.credited&&<small className="block">Credit {money(x.credited,currency)}</small>}</td><td>{money(x.paid,currency)}{!!x.refunded&&<small className="block">Refunded {money(x.refunded,currency)}</small>}</td><td>{money(outstanding(x),currency)}</td></tr>)}</tbody></table>
  <strong>Balance · {money(statement.reduce((s,x)=>s+outstanding(x),0),currency)}</strong><p>Prepared with Ravion Business</p></article>}
  {edit&&!c.merged_into&&<button onClick={()=>void run({action:c.archived?"restore":"archive",id})}>{c.archived?"Restore":"Archive"}</button>}</div>}
  {item&&<div className="panel"><h2>{item.name} · {item.sku}</h2><Inventory key={id} data={a} run={run} item={item}/>
   {item.details&&<><p>{item.details.category} · {item.details.description}</p>
     <p>Estimated unit cost · {money(item.details.cost??0,item.currency)} · {item.details.taxCategory}</p>
     {item.details.supplier&&<p>Preferred supplier · {a.contacts.find(c=>c.id===item.details?.supplier)?.name}</p>}
     {item.details.barcode&&<p>Barcode · {item.details.barcode}</p>}</>}
   {edit&&cashier(a.role)&&!item.quantity&&!item.reserved&&<button onClick={()=>void run({action:item.archived?"restoreItem":"archiveItem",id:item.id})}>{item.archived?"Restore item":"Archive item"}</button>}{item.kind==="stock"&&<><p>{item.quantity} on hand · {item.reserved} held · {money(item.valuation,item.currency)} stock value</p>
  {a.movements.filter(m=>m.item===id).map((m,i)=><div key={i} className="entry">{m.created_at.slice(0,10)} · {m.kind} · {m.quantity} {item.unit} · {money(m.cost,item.currency)}</div>)}</>}</div>}
  {list}{!count&&<p>No linked documents.</p>}</>}</>:<>
  {tab==="Inventory"&&<div className="rv-actions my-4">
    <a className="rv-ctl" href="#receive-goods">Receive stock</a>
    {edit&&cashier(a.role)&&<label>Adjust stock<select value="" onChange={e=>{if(e.target.value)open(e.target.value);}}>
      <option value="">Choose stock item</option>{stock.filter(x=>!x.archived).map(x=><option value={x.id} key={x.id}>{x.sku} · {x.name}</option>)}
    </select></label>}
    <button onClick={()=>navigate("Purchases")}>Purchase orders</button>
    <button disabled={!items.length} onClick={()=>download([["SKU","Name","Kind","On hand","Reserved","Available","Currency","Value (minor units)"],...items.map(x=>[x.sku,x.name,x.kind,x.quantity,x.reserved,x.quantity-x.reserved,x.currency,x.valuation])])}>Export stock</button>
    <a className="rv-ctl" href="/business/books?view=Contacts&kind=supplier">Suppliers</a>
  </div>}
  <div className="rv-actions my-4">{tabs[tab].filter(k=>(tab!=="Sales"||!category||category===k)&&edit&&(k!=="payroll"||cashier(a.role))&&a.plan==="standard").map(k=><button key={k} className="primary" onClick={()=>compose(k)}>{k==="item"?"Add item":(k==="settings"?"Edit ":"New ")+names[k].toLowerCase()}</button>)}
    {tab==="Sales"&&edit&&(!category||invoices)&&<button onClick={()=>{display(true);updateRoute("Sales","invoice",true);}}>15 layouts</button>}
    {invoices&&a.plan==="standard"&&cashier(a.role)&&<details className="rv-sections">
     <summary>Record payment</summary>
     <div className="rv-choose-payment">
      <h3>Choose an open invoice</h3><p className="muted">Record only payments already received elsewhere.</p>
      {!payable.length&&<p>No open invoices available in this selection.</p>}
      {payable.map(x=><button key={x.id} onClick={()=>{toPayment.current=true;open(x.id);}}>{x.number} · {x.body.contact} · {money(outstanding(x),x.currency)}</button>)}
     </div></details>}
    {tab==="Sales"&&<select className="rv-currency" aria-label="Sales summary currency" value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(code=><option key={code}>{code}</option>)}</select>}
   </div>
  {tab==="Sales"&&<>
    <div className="rv-metrics">{([["Recognised sales",numbers.netSales,"Delivered before tax"],["Collected",numbers.received,"Recorded payments"],["Open",numbers.receivable,"Unpaid invoices"],["Overdue",numbers.overdue,"Past due"]] as const).map(([title,n,info])=>
      <div key={title}>{title}<strong>{money(n,currency).replace(/\.00$/,"")}</strong><small>{info}</small></div>)}</div>
    {!category&&<div className="rv-ledger-panels">
     <section className="panel"><div className="row"><h2>Profit</h2><button onClick={()=>navigate("Reports")}>Reports →</button></div>
     {([["Gross profit",numbers.gross],["Commission",numbers.commission],["Operating expenses",numbers.expenses-numbers.direct],["Contribution before payroll",numbers.contribution]] as const).map(([k,v])=><div className="rv-fee-line" key={k}>{k}<strong>{money(v,currency)}</strong></div>)}</section>
     <section className="panel"><h2>Revenue breakdown</h2>
     {([["Recognised sales",numbers.netSales],["Stock cost",numbers.stockCost],["Supplier costs",numbers.billCost],["Direct expenses",numbers.direct]] as const).map(([k,v])=><div className="rv-fee-line" key={k}>{k}<strong>{money(v,currency)}</strong></div>)}</section>
    </div>}
    <p className="muted mb-4">All sales · {currency}. Document search covers all currencies.</p>
  </>}
  {tab==="Sales"&&!category&&<section className="panel"><h2>Sales history</h2><div className="rv-links mt-3">
   {kinds.Sales.map(k=><a href={"/business/books?view=Sales&kind="+k} key={k}>{names[k]}s</a>)}
   {["Contacts","Inventory","Activity",...(reviewer(a.role)?["Commissions"]:[])].map(k=><button key={k} onClick={()=>navigate(k)}>{k}</button>)}</div></section>}
  {tab==="Payroll"&&reviewer(a.role)&&<Register data={a} open={open}/>}
  {tab==="Payroll"&&<Workforce key={paramsFromDashboard.get("employee")} initial={paramsFromDashboard.get("employee")||""} data={a} run={run} open={open}/>}
  {tab==="Expenses"&&<Budgets data={a} run={run}/>}
  {reports&&<Projects data={a} run={run} open={open}/>}
  {(summary||reports)&&<><div className="bar"><label>Reporting currency<select value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select></label>
  {reports&&<><label>Project<input value={project} onChange={e=>job(e.target.value)}/></label><label>Branch<input value={branch} onChange={e=>site(e.target.value)}/></label></>}</div>
  <div className="tiles">{(Object.keys(metrics) as (keyof typeof metrics)[]).slice(0,summary?6:undefined).map(k=><div className="tile" key={k}>{metrics[k]}<strong>{money(numbers[k],currency)}</strong></div>)}</div>
  <p className="muted mb-4">All time · {currency} only · Based on entries visible to you. {reports?"Contribution excludes payroll, capital costs and tax adjustments. Missing costs can overstate profit.":"Document list includes all currencies."}</p>
  {summary&&a.documents.filter(x=>x.repeat_state==="active"&&x.next_issue&&x.next_issue<=new Date().toISOString().slice(0,10)).map(x=><button key={x.id} onClick={()=>open(x.id)}>{(a.generationFailures??[]).some(f=>f.series===x.id&&f.cycle===x.next_issue)?"Review blocked cycle":"Recurring invoice due"} · {x.number}</button>)}
  {summary&&<section className="panel"><h2>Quick actions</h2><div className="bar">
  {["Inventory","Contacts","Expenses","Reports","Activity"].map(t=><button key={t} onClick={()=>navigate(t)}>{t} →</button>)}</div></section>}
  {summary&&<p className="panel">{a.documents.filter(x=>x.state==="pending").length} awaiting approval · {a.items.filter(needsStock).length} low stock items</p>}</>}
  {reports&&<Review data={a} docs={docs} currency={currency} open={open} download={download}/>}
  {tab==="Activity"?<div className="panel"><h2>Last 100 actions</h2>{a.history.map((x,i)=><p className="entry" key={i}>{new Date(x.created_at).toLocaleString()} · {x.operation} · {a.documents.find(y=>y.id===x.result)?.number||x.result.slice(0,8)}</p>)}{!a.history.length&&"No activity yet."}</div>:tab==="Preferences"?<>
  {a.sandboxPlan&&a.role==="owner"&&a.lab&&!a.managementOnly&&<section className="panel mb-4" aria-labelledby="api-plan">
   <p className="text-sm font-semibold">Business Books · Sandbox</p>
   <h2 id="api-plan">Invoice API access</h2>
   <p>Share invoice numbers, dates, payment status and totals with one test integration. Customer details stay private.</p>
   <p className="my-3">{plans?.offers.length?"Test prices only":"30 days"} · No charge · No automatic renewal</p>
   {!!plans?.offers.length&&<div className="grid gap-3 my-3 md:grid-cols-2">
    {plans.offers.map(({revision,terms:t})=><article key={revision} className="rounded-xl border p-4">
      <h3>{t.name}</h3>
      <p><strong>{money(t.monthly,t.currency??"NGN")}</strong> per month · {money(t.annual,t.currency??"NGN")} per year</p>
      <p>{t.requests.toLocaleString()} requests per period</p>
      {Object.entries(t.limits??{}).map(([key,n])=><p key={key}>{n} {key}</p>)}
      <p>Additional API reads · {t.records?.join(", ")||"None"}</p>
      <p>Invoice API reports · {t.invoiceReports?"Included":"Off"}</p>
      <p>Document approval · {t.independentOnly?"Independent only":"Workspace policy"}</p>
      <small>{t.trialDays} days to try · {t.graceDays} days of grace</small>
    </article>)}
   </div>}
   {!!plans?.usage&&Object.keys(plans.usage).length>0&&<section aria-label="Plan usage" className="my-4">
    <h3>Current usage</h3>
    {Object.entries(plans.usage).map(([metric,used])=>{
      const cap=plans.history[0]?.terms.limits?.[metric as keyof typeof plans.usage];
      return cap?<label className="block capitalize" key={metric}>{metric} · {used} of {cap}
       <progress className="block w-full" value={Math.min(used??0,cap)} max={cap}/></label>:null;
    })}
   </section>}
   {!!plans?.history.length&&<details className="my-3"><summary>Test plan history and usage</summary>
    {plans.history.map(h=><div key={h.version} className="py-3 border-b">
     <strong>{h.terms.name} · {h.state}</strong>
     <p>{h.cadence} · {h.requests} of {h.terms.requests} requests · No funds moved</p>
     <p>Period end {new Date(h.expires_at).toLocaleDateString("en-GB")}</p>
    </div>)}
   </details>}
   {inbox&&<section className="my-4 rounded-xl border p-4" aria-label="Test webhook deliveries">
    <h3>Payment webhooks</h3>
    <p>Send new test invoice results to a private simulator. No external requests.</p>
    <button disabled={busy||!edit} onClick={()=>void run({action:"testSubscription",version:inbox.version,enabled:!inbox.enabled})}>{inbox.enabled?"Pause test deliveries":"Subscribe to test results"}</button>
    <details className="mt-3"><summary>Delivery history ({inbox.events.length})</summary>
     {inbox.events.map((entry,i)=>{
      const latest=inbox.events.findIndex(x=>x.event===entry.event)===i;
      const available=latest&&inbox.enabled&&entry.subscription===inbox.version&&entry.attempt<3&&entry.outcome!=="received";
      const send=(scenario:string)=>run({action:"testDelivery",attempt:entry.attempt,event:entry.event,version:inbox.version,scenario});
      return <article key={entry.event+entry.attempt} className="border-b py-3">
       <strong>TEST-{entry.event.slice(0,8)} · {entry.outcome}</strong>
       <p>{new Date(entry.created_at).toLocaleString("en-GB")}</p>
       {available&&<div className="flex flex-wrap gap-2">
        <button disabled={busy||!edit} onClick={()=>void send("receive")}>{entry.attempt===1?"Simulate delivery":"Retry delivery"}</button>
        <button disabled={busy||!edit} onClick={()=>void send("fail")}>Simulate failure</button>
       </div>}
      </article>;
     })}
    </details>
   </section>}
   {!!plans?.invoices?.length&&<section aria-label="Test billing history" className="my-4 rounded-xl border p-4">
    <h3>Test invoices and payments</h3>
    <p role="status">{plans.invoices[0].outcome==="failed"?"Test payment declined. Access is unchanged.":"Test payment confirmed. No money moved."}</p>
    {plans.invoices.map(i=><details key={i.request} className="py-2 border-b">
     <summary>{i.name} · {money(i.amount,i.currency??"NGN")} · {i.outcome}</summary>
     <p>{new Date(i.created_at).toLocaleDateString("en-GB")} · {i.cadence} · Test {i.method}</p>
     <p className="break-all">Invoice TEST-{i.request}</p>
     <p>Simulation only · No funds moved</p>
    </details>)}
   </section>}
   {a.sandboxPlan.credential&&<><p>{plans?.history[0]?.state==="grace"?"In grace period · Original end":"Active until"} {new Date(a.sandboxPlan.expires_at!).toLocaleDateString("en-GB")} · {a.sandboxPlan.keys.find(k=>k.id===a.sandboxPlan?.credential)?.label}</p>
    <button disabled={busy||!edit} onClick={()=>void run({action:"sandboxPlan",version:a.sandboxPlan?.version,credential:null})}>Cancel API access</button></>}
   {(!a.sandboxPlan.credential||!!plans?.offers.length)&&(a.sandboxPlan.keys.length?<form onSubmit={e=>{
     e.preventDefault();
     const form=new FormData(e.currentTarget),credential=form.get("credential");
     const method=form.get("method");
     void run({action:"sandboxPlan",version:a.sandboxPlan?.version,credential,
       ...(form.has("scopeConsent")?{acceptedRecords:selectedOffer?.terms.records}:{}),
       ...(plans?.offers.length?{revision:Number(offerId),cadence:period}:{}),
       ...(charge===undefined?{}:{payment:{expected:charge,currency:selectedOffer?.terms.currency??"NGN",method:method==="wallet"?"wallet":"card",scenario:method==="decline"?"decline":"approve"}})});
   }}>
   {!!plans?.offers.length&&<div className="grid gap-3 sm:grid-cols-2">
     <label>Plan<select className="block w-full my-2" name="revision" required value={offerId} onChange={e=>pickOffer(e.target.value)}><option value="" disabled>Choose a plan</option>
      {plans.offers.map(x=><option key={x.revision} value={x.revision}>{x.terms.name}</option>)}</select></label>
     <label>Test period<select className="block w-full my-2" name="cadence" required value={period} onChange={e=>pickPeriod(e.target.value)}>
      <option value="" disabled>Choose a period</option>
      {!a.sandboxPlan.credential&&!plans.usedTrial&&<option value="trial">Trial</option>}<option value="monthly">30 days</option><option value="annual">365 days</option></select></label>
   </div>}
   {!!selectedOffer?.terms.records?.length&&<label key={selectedOffer.revision} className="block my-3"><input type="checkbox" name="scopeConsent" required/> Allow the selected sandbox key to read {selectedOffer.terms.records.join(", ")} for this period and its grace period.</label>}
   {selectedOffer?.terms.independentOnly&&<p role="status">Activating this plan requires a second person to review documents. This policy stays in place after cancellation until you change it.</p>}
   {charge!==undefined&&<div className="my-3 rounded-xl border p-3">
    <strong>Test total · {money(charge,selectedOffer?.terms.currency??"NGN")}</strong>
    <label className="block">Simulate payment<select className="block w-full my-2" name="method" required defaultValue="">
     <option value="" disabled>Choose a test method</option>
     <option value="approve">Test card · approved</option><option value="decline">Test card · declined</option><option value="wallet">Test wallet</option>
    </select></label>
    {a.sandboxPlan.credential&&<label><input type="checkbox" required/> Start the new period today. This replaces the current period and its unused requests.</label>}
   </div>}
   {a.sandboxPlan.credential?<input type="hidden" name="credential" value={a.sandboxPlan.credential}/>:<label>Sandbox key<select className="block w-full my-2" name="credential" required defaultValue="">
   <option value="" disabled>Select a test key</option>{a.sandboxPlan.keys.map(k=><option value={k.id} key={k.id}>{k.label}</option>)}</select></label>}
   <button className="primary" disabled={busy||!edit}>{a.sandboxPlan.credential?"Renew or change test plan":plans?.offers.length?"Activate test plan":"Start 30-day test"}</button></form>:<p>Create a sandbox key in the developer tools to start.</p>)}
  </section>}
  <div className="panel">{a.preferences.template||"Classic"} · {a.preferences.approval||"Independent"} approval<p>{a.preferences.terms}</p>{a.preferences.footer&&<p>Footer · {a.preferences.footer}</p>}</div></>:<>
  {tab==="Contacts"&&<><label>Filter contacts<select value={filter} onChange={e=>{filterBy(e.target.value);more(20);}}>
    {["All","Active","customer","supplier","Unpaid","Late","Archived"].map(f=><option key={f} value={f}>{f==="customer"?"Active customers":f==="supplier"?"Active suppliers":f==="Unpaid"?"Customers with unpaid invoices":f==="Late"?"Customers with overdue invoices":f}</option>)}</select></label>
    <details className="rv-file-tools"><summary>Import or export contacts</summary>{edit&&<Import run={run}/>}<ContactFiles contacts={contacts} edit={edit} download={download} run={run}/></details></>}
  {tab==="Inventory"&&<div className="row"><button type="button" aria-pressed={filter==="Low stock"} onClick={()=>{filterBy(filter==="Low stock"?"All":"Low stock");more(20);}}>{filter==="Low stock"?"Show all items":"Low stock · "+a.items.filter(needsStock).length}</button></div>}
  <label className="rv-doc-search">{tab==="Inventory"?"Search name, SKU, barcode or category":"Search records"}<input type="search" value={query} onChange={e=>{matchStatus("");search(e.target.value);more(20);}}/></label>
  <div className="panel">{tab==="Contacts"?contacts.slice(0,limit).map(x=><button type="button" className="rv-contact-row" key={x.id} onClick={()=>open(x.id)}>
    <span aria-hidden>{x.name.slice(0,1).toUpperCase()}</span><span><b>{x.name}</b><small>{x.archived?"Archived":x.details.email||x.details.phone||"No contact details"}</small>
      {Array.from(owed?.get(x.id)??[]).map(([code,v])=><small className="block" key={code}>Open {money(v.amount,code)}{v.late>0?" · Overdue "+money(v.late,code):""}{v.disputed?" · Includes dispute":""}</small>)}</span>
    <span>{x.kind} ›</span></button>):tab==="Inventory"?<>
   <div className="row"><h2>Stock by item</h2><button onClick={()=>navigate("Purchases")}>Purchase orders →</button></div>
   <table className="rv-history"><thead><tr>{["SKU","Product","On hand","Reserved","Available","Unit price","Stock value"].map(t=><th key={t}>{t}</th>)}</tr></thead>
   <tbody>{stock.slice(0,limit).map(x=><tr key={x.id}>
    <td data-title="SKU">{x.sku||"—"}</td><td data-title="Product"><button onClick={()=>open(x.id)}>{x.name}</button><small>{x.archived?"Archived":x.kind}</small></td>
    <td data-title="On hand">{x.kind==="stock"?x.quantity:"—"}</td><td data-title="Reserved">{x.kind==="stock"?x.reserved:"—"}</td>
    <td data-title="Available">{x.kind==="stock"?x.quantity-x.reserved:"—"}{needsStock(x)&&<small>Low stock</small>}</td>
    <td data-title="Unit price">{money(x.price,x.currency)} / {x.unit}</td>
    <td data-title="Stock value">{x.kind==="stock"?money(x.valuation,x.currency):"—"}</td></tr>)}</tbody></table>
    {!stock.length&&<p>No matching stock items.</p>}
    <p className="muted">Reservations reduce availability. Select a product to adjust stock or review its history.</p>
    <h2 className="mt-6">Movement history</h2>
    {!movements.length&&<p className="muted">No stock movements recorded.</p>}
    {movements.slice(0,limit).map((m,i)=><div key={i} className="rv-fee-line"><button onClick={()=>open(m.item)}>{byItem.get(m.item)?.name}</button><span>{m.kind.replaceAll("_"," ")} · {m.quantity}</span><time>{m.created_at.slice(0,10)}</time></div>)}
    {movements.length>limit&&count<=limit&&<button onClick={()=>more(limit+20)}>More movements</button>}
    <h2 className="mt-6">Services</h2>
    <p className="muted">Services and made-to-order items have no stock balance.</p>
    {services.slice(0,limit).map(x=><div key={x.id} className="rv-fee-line"><button onClick={()=>open(x.id)}>{x.name}</button><span>{x.sku} · {x.kind==="order"?"Made to order":"Service"} {x.archived?"· Archived":""}</span><b>{money(x.price,x.currency)} / {x.unit}</b></div>)}
    <section id="receive-goods" className="mt-6 scroll-mt-24">
     <h2>Receive goods</h2>
     {receivable.length===0&&<p className="muted">No approved orders awaiting delivery.</p>}
     {receivable.map(x=><div key={x.id} className="rv-fee-line"><button onClick={()=>open(x.id)}>{x.number} · {x.body.contact}</button><span>{x.delivery}</span><button onClick={()=>open(x.id)}>Review delivery →</button></div>)}
     {edit&&<a className="rv-ctl" href="/business/books?view=Purchases&new=purchase">New purchase order</a>}
    </section>
   </>:list}
  {!count&&<p className="muted my-3">{query?"No matching records.":"No records yet. Start with a contact and an inventory item to prepare a sale."}</p>}</div></>}</>}
  {!controlTabs.includes(tab)&&!paymentTabs.includes(tab)&&!d&&!form&&count>limit&&<button onClick={()=>more(limit+20)}>Show more</button>}
  </>;
 }
 return <BusinessShell businessName={data?.brand}><div className="books">
 {saved&&saved===id&&!form&&data?.documents.some(doc=>doc.id===saved)&&<div className="rv-surface rv-spread mb-3" role="status" id="saved-record">
   <strong>Record saved · {data.documents.find(doc=>doc.id===saved)?.number}</strong>
   <button type="button" className="rv-ctl" onClick={()=>recordSaved("")}>Dismiss</button>
 </div>}
 {error&&<div role="alert" className="alert">{error} {!data&&<button onClick={()=>reload(refresh+1)}>Retry</button>}</div>}
 {data?<fieldset disabled={busy} className="min-w-0">{content(data)}</fieldset>:!error&&<p role="status">Loading business records…</p>}</div></BusinessShell>;
}
