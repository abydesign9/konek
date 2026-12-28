"use client";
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
import {ContactFiles,CustomerActivity} from "./Contacts";
import {outstanding} from "@/lib/books/balances";
import Document from "./Document";

const tabs:Record<string,string[]>={Summary:["invoice","expense"],Sales:["quote","order","invoice"],Contacts:["customer","supplier"],Inventory:["item"],Purchases:["purchase"],Expenses:["expense"],Payroll:["payroll"],Reports:[],Activity:[],Preferences:["settings"]};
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
 const [data,set]=useState<Desk>(),[error,warn]=useState(""),[busy,lock]=useState(false),[refresh,reload]=useState(0);
 const [tab,switchTab]=useState("Summary"),[form,compose]=useState(""),[id,open]=useState(""),[query,search]=useState(""),[limit,more]=useState(20);
 const [currency,choose]=useState("NGN"),[project,job]=useState(""),[branch,site]=useState("");
 const [link,share]=useState("");
 const [filter,filterBy]=useState("All");
 const retry=useRef({body:"",key:""}),pending=useRef(false);
 useEffect(()=>{let alive=true;warn("");request().then(x=>{if(alive)set(x);}).catch(e=>{if(alive)warn(e.status?e.message:"Could not load your records.");});return ()=>{alive=false;};},[refresh]);
 const run:Run=async input=>{
  if(pending.current)return;
  pending.current=true;lock(true);warn("");
  const body=JSON.stringify(input);
  if(body!==retry.current.body)retry.current={body,key:crypto.randomUUID()};
  try{
   const result=await request({method:"POST",body,headers:{"Content-Type":"application/json","Idempotency-Key":retry.current.key}});
   share(result.token?location.origin+(input.action==="requestInvoice"?"/review-invoice#":"/review-quote#")+result.token:"");
   compose("");open(input.action==="addEvidence"&&["project","employee"].includes(String(input.kind))?"":result.id);set(undefined);retry.current.body="";
   set(await request());window.scrollTo(0,0);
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
   share("");switchTab(t);compose("");open("");search("");filterBy("All");more(20);warn("");site("");job("");
 }
 function content(a:Desk){
  const p=a.payments.find(x=>x.id===id),d=a.documents.find(x=>x.id===(p?.document||id)),c=a.contacts.find(x=>x.id===id),item=a.items.find(x=>x.id===id);
  const edit=a.plan==="standard"&&editor(a.role),summary=tab==="Summary",reports=tab==="Reports",details=d||c||item;
  const match=(s:string)=>s.toLowerCase().includes(query.trim().toLowerCase());
  const aliases=new Set(c?a.contacts.filter(x=>x.merged_into===c.id).map(x=>x.id):[]);
  const docs=a.documents.filter(x=>c?x.contact===c.id||aliases.has(x.contact):item?x.body.lines.some(l=>l.item===item.id):(!kinds[tab]||kinds[tab].includes(x.kind))&&(!reports||x.currency===currency&&(!project||project===x.project)&&(!branch||branch===x.branch))&&match([x.number,x.body.contact,x.project,x.branch,x.body.reference,x.body.milestone?.label,x.body.quotation,x.body.customerOrder,status(x)].join(" ")));
  const contacts=a.contacts.filter(x=>(filter==="All"||(filter==="Archived"?x.archived:!x.archived&&(filter==="Active"||x.kind===filter)))&&match([x.name,x.kind,...Object.values(x.details)].join(" ")));
  const items=a.items.filter(x=>match(x.sku+" "+x.name));
  const count=c||item?docs.length:tab==="Contacts"?contacts.length:tab==="Inventory"?items.length:docs.length;
  const statement=docs.filter(x=>x.currency===currency&&x.state==="issued");
  const numbers=report(a,currency,project,branch);
  const list=<><div className="row"><h3>{summary&&!details?"Recent documents":"Documents"}</h3>
    {docs.length>0&&<button onClick={()=>download([["Number","Party","Date","Due","Currency","Total","Net paid","Credited","Refunds included in credits","Outstanding","Status"],...docs.map(x=>[x.number,x.body.contact,x.issued,x.due,x.currency,(x.total/100).toFixed(2),(x.paid/100).toFixed(2),((x.credited??0)/100).toFixed(2),((x.refunded??0)/100).toFixed(2),x.state==="issued"?(outstanding(x)/100).toFixed(2):"",status(x)])])}>Export CSV</button>}</div>
    {docs.slice(0,limit).map(x=><div key={x.id} className="row entry"><div><button onClick={()=>open(x.id)}>{x.number}</button> {x.body.contact}<p className="muted">{x.body.milestone?.label||names[x.kind]} · {x.issued}</p></div><strong>{money(x.total,x.currency)}</strong><span className="pill">{status(x)}</span></div>)}</>;
  return <>
  <div className="row"><div><p className="eyebrow">{a.brand} · {a.role}</p><h1>Business books</h1></div><span className="pill">External records only</span></div>
  <nav className="bar">{Object.keys(tabs).filter(t=>t==="Preferences"?a.role==="owner":t!=="Payroll"||reviewer(a.role)).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>navigate(t)}>{t}</button>)}</nav>
  {a.plan!=="standard"&&<p className="alert">Read only. You can still view and export records.</p>}
  {form?<Compose selected={c} original={form==="replaceInvoice"||form==="editDraft"||d?.kind==="quote"?d:undefined} replace={form==="replaceInvoice"} revise={form==="reviseQuote"} key={form} kind={form==="reviseQuote"?"quote":form==="replaceInvoice"||form==="editDraft"?"invoice":form} data={a} run={run} busy={busy} cancel={()=>compose("")}/>:details?<><button className="my-4" onClick={()=>{share("");open("");}}>← Back to {tab}</button>
  {link&&d?.shared&&!p&&<div className="panel no-print">
  <label>{d.kind==="invoice"?"Private invoice link":"Private quotation link"}<input value={link} readOnly onFocus={e=>e.target.select()}/></label>
  {link.split("#")[1]?.includes(".")&&<p className="alert">Guest simulation enabled. This link lets its holders run test payments and see each other’s test history. Keep it within the lab.</p>}
  <p>{d.kind==="invoice"?"Anyone with this link can see invoice items, the current balance and confirmed receipts.":"Anyone with this link can read the quotation terms and respond once."} The link includes customer order details, descriptions and the document footer. Share privately. A new link cancels the old one.</p>
  <button onClick={()=>navigator.clipboard.writeText(link).then(()=>alert("Link copied.")).catch(()=>alert("Select the link and copy it manually."))}>Copy private link</button>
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
  <strong>Balance · {money(statement.reduce((s,x)=>s+outstanding(x),0),currency)}</strong><p>Prepared with Konek Business</p></article>}
  {edit&&!c.merged_into&&<button onClick={()=>void run({action:c.archived?"restore":"archive",id})}>{c.archived?"Restore":"Archive"}</button>}</div>}
  {item&&<div className="panel"><h2>{item.name} · {item.sku}</h2><Inventory key={id} data={a} run={run} item={item}/>
   {item.details&&<><p>{item.details.category} · {item.details.description}</p>
     <p>Estimated unit cost · {money(item.details.cost??0,item.currency)} · {item.details.taxCategory}</p>
     {item.details.supplier&&<p>Preferred supplier · {a.contacts.find(c=>c.id===item.details?.supplier)?.name}</p>}
     {item.details.barcode&&<p>Barcode · {item.details.barcode}</p>}</>}
   {edit&&cashier(a.role)&&!item.quantity&&!item.reserved&&<button onClick={()=>void run({action:item.archived?"restoreItem":"archiveItem",id:item.id})}>{item.archived?"Restore item":"Archive item"}</button>}{item.kind==="stock"&&<><p>{item.quantity} on hand · {item.reserved} held · {money(item.valuation,item.currency)} stock value</p>
  {a.movements.filter(m=>m.item===id).map((m,i)=><div key={i} className="entry">{m.created_at.slice(0,10)} · {m.kind} · {m.quantity} {item.unit} · {money(m.cost,item.currency)}</div>)}</>}</div>}
  {list}{!count&&<p>No linked documents.</p>}</>}</>:<>
  <div className="bar my-4">{tabs[tab].filter(k=>edit&&(k!=="payroll"||cashier(a.role))&&a.plan==="standard").map(k=><button key={k} className="primary" onClick={()=>compose(k)}>{k==="settings"?"Edit ":"New "}{names[k].toLowerCase()}</button>)}</div>
  {tab==="Payroll"&&<Workforce data={a} run={run} open={open}/>}
  {tab==="Expenses"&&<Budgets data={a} run={run}/>}
  {reports&&<Projects data={a} run={run} open={open}/>}
  {(summary||reports)&&<><div className="bar"><label>Reporting currency<select value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select></label>
  {reports&&<><label>Project<input value={project} onChange={e=>job(e.target.value)}/></label><label>Branch<input value={branch} onChange={e=>site(e.target.value)}/></label></>}</div>
  <div className="tiles">{(Object.keys(metrics) as (keyof typeof metrics)[]).slice(0,summary?4:undefined).map(k=><div className="tile" key={k}>{metrics[k]}<strong>{money(numbers[k],currency)}</strong></div>)}</div>
  <p className="muted mb-4">All time · {currency} only · Based on entries visible to you. {reports?"Contribution excludes payroll, capital costs and tax adjustments. Missing costs can overstate profit.":"Document list includes all currencies."}</p>
  {summary&&a.documents.filter(x=>x.repeat_state==="active"&&x.next_issue&&x.next_issue<=new Date().toISOString().slice(0,10)).map(x=><button key={x.id} onClick={()=>open(x.id)}>{(a.generationFailures??[]).some(f=>f.series===x.id&&f.cycle===x.next_issue)?"Review blocked cycle":"Recurring invoice due"} · {x.number}</button>)}
  {summary&&<p className="panel">{a.documents.filter(x=>x.state==="pending").length} awaiting approval · {a.items.filter(x=>x.kind==="stock"&&x.quantity-x.reserved<=x.minimum).length} low stock items</p>}</>}
  {reports&&<Review data={a} docs={docs} currency={currency} open={open} download={download}/>}
  {tab==="Activity"?<div className="panel"><h2>Last 100 actions</h2>{a.history.map((x,i)=><p className="entry" key={i}>{new Date(x.created_at).toLocaleString()} · {x.operation} · {a.documents.find(y=>y.id===x.result)?.number||x.result.slice(0,8)}</p>)}{!a.history.length&&"No activity yet."}</div>:tab==="Preferences"?<div className="panel">{a.preferences.template||"Classic"} · {a.preferences.approval||"Independent"} approval<p>{a.preferences.terms}</p>{a.preferences.footer&&<p>Footer · {a.preferences.footer}</p>}</div>:<>
  {tab==="Contacts"&&<><label>Filter contacts<select value={filter} onChange={e=>{filterBy(e.target.value);more(20);}}>
    {["All","Active","customer","supplier","Archived"].map(f=><option key={f} value={f}>{f==="customer"?"Active customers":f==="supplier"?"Active suppliers":f}</option>)}</select></label>
    <ContactFiles contacts={contacts} edit={edit} download={download} run={run}/></>}
  <label>Search records<input type="search" value={query} onChange={e=>{search(e.target.value);more(20);}}/></label>
  <div className="panel">{tab==="Contacts"?contacts.slice(0,limit).map(x=><p className="entry" key={x.id}><button onClick={()=>open(x.id)}>{x.name}</button> {x.kind} · {x.archived?"Archived":x.details.email||x.details.phone}</p>):tab==="Inventory"?items.slice(0,limit).map(x=><div className="row entry" key={x.id}><button onClick={()=>open(x.id)}>{x.name}</button>{x.archived?"Archived · ":""}{x.sku} · {money(x.price,x.currency)} / {x.unit} {x.kind==="stock"?x.quantity-x.reserved+" available "+(x.quantity-x.reserved<=x.minimum?"· Low stock":""):x.kind}</div>):list}
  {!count&&<p className="muted my-3">{query?"No matching records.":"No records yet. Start with a contact and an inventory item to prepare a sale."}</p>}</div></>}</>}
  {!d&&!form&&count>limit&&<button onClick={()=>more(limit+20)}>Show more</button>}
  </>;
 }
 return <BusinessShell businessName={data?.brand}><div className="books">
 {error&&<div role="alert" className="alert">{error} {!data&&<button onClick={()=>reload(refresh+1)}>Retry</button>}</div>}
 {data?<fieldset disabled={busy} className="min-w-0">{content(data)}</fieldset>:!error&&<p role="status">Loading business records…</p>}</div></BusinessShell>;
}
