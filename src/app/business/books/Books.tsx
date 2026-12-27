"use client";
import {useEffect,useRef,useState} from "react";
import {BusinessShell} from "@/components/BusinessShell";
import {businessFetch} from "@/lib/business/scopedFetch";
import {type Desk,editor,cashier,reviewer,status} from "@/lib/books/model";
import {currencies,money} from "@/lib/books/math";
import {Import} from "./Import";
import {Review} from "./Review";
import {report,csv} from "@/lib/books/report";
import {Compose,names,type Run} from "./Compose";
import Document from "./Document";

const tabs:Record<string,string[]>={Summary:["invoice","expense"],Sales:["quote","invoice"],Contacts:["customer","supplier"],Inventory:["item"],Purchases:["purchase"],Expenses:["expense"],Payroll:["payroll"],Reports:[],Activity:[],Preferences:["settings"]};
const kinds:Record<string,string[]>={Sales:["quote","invoice"],Purchases:["purchase","bill"],Expenses:["expense"],Payroll:["payroll"]};
const metrics={invoiced:"Invoiced",received:"Payments received",receivable:"Outstanding",overdue:"Overdue",payable:"To pay",paidOut:"Payments made",cash:"Net recorded cash flow",netSales:"Delivered sales before tax",stockCost:"Stock cost",billCost:"Non-stock bills",direct:"Delivery and direct expenses",gross:"Gross profit",expenses:"Expenses incl. direct costs",commission:"Earned commission on deliveries",contribution:"Contribution before payroll"};
async function request(init:RequestInit={}){
 const res=await businessFetch("/api/business/books",{...init,signal:AbortSignal.timeout(18000)});
 const json=await res.json();
 if(!res.ok)throw Object.assign(new Error(json.error||"Check access and try again."),{status:res.status});
 return json;
}
function download(rows:(string|number)[][]){
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv(rows)],{type:"text/csv;charset=utf-8"}));a.download="ravion-business.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export default function Books(){
 const [data,set]=useState<Desk>(),[error,warn]=useState(""),[busy,lock]=useState(false),[refresh,reload]=useState(0);
 const [tab,switchTab]=useState("Summary"),[form,compose]=useState(""),[id,open]=useState(""),[query,search]=useState(""),[limit,more]=useState(20);
 const [currency,choose]=useState("NGN"),[project,job]=useState(""),[branch,site]=useState("");
 const [link,share]=useState("");
 const [from,start]=useState(""),[until,end]=useState("");
 const retry=useRef({body:"",key:""}),pending=useRef(false);
 useEffect(()=>{let alive=true;warn("");request().then(x=>{if(alive)set(x);}).catch(e=>{if(alive)warn(e.status?e.message:"Could not load your records.");});return ()=>{alive=false;};},[refresh]);
 const run:Run=async input=>{
  if(pending.current)return;
  pending.current=true;lock(true);warn("");
  const body=JSON.stringify(input);
  if(body!==retry.current.body)retry.current={body,key:crypto.randomUUID()};
  try{
   const result=await request({method:"POST",body,headers:{"Content-Type":"application/json","Idempotency-Key":retry.current.key}});
   share(result.token?location.origin+"/review-quote#"+result.token:"");
   compose("");open(result.id);set(undefined);retry.current.body="";
   set(await request());window.scrollTo(0,0);
  }catch(e){
   const err=e as {status:number;message:string};
   if(err.status===401||err.status===403&&/role|active verified|paused|workspace/i.test(err.message)){set(undefined);compose("");}
   warn(err.status?err.message:"Connection interrupted. Check activity before creating another record.");window.scrollTo(0,0);
  }finally{pending.current=false;lock(false);}
 };
 function navigate(t:string){
   if(form&&!confirm("Discard this form?"))return;
   share("");switchTab(t);compose("");open("");search("");more(20);warn("");site("");job("");start("");end("");
 }
 function content(a:Desk){
  const p=a.payments.find(x=>x.id===id),d=a.documents.find(x=>x.id===(p?.document||id)),c=a.contacts.find(x=>x.id===id),item=a.items.find(x=>x.id===id);
  const edit=a.plan==="standard"&&editor(a.role),summary=tab==="Summary",reports=tab==="Reports",details=d||c||item;
  const match=(s:string)=>s.toLowerCase().includes(query.trim().toLowerCase());
  const docs=a.documents.filter(x=>c?x.contact===c.id:item?x.body.lines.some(l=>l.item===item.id):(!kinds[tab]||kinds[tab].includes(x.kind))&&(!reports||(!from||x.issued>=from)&&(!until||x.issued<=until)&&x.currency===currency&&(!project||project===x.project)&&(!branch||branch===x.branch))&&match([x.number,x.body.contact,x.project,x.branch,x.body.reference,status(x)].join(" ")));
  const contacts=a.contacts.filter(x=>match([x.name,x.kind,...Object.values(x.details)].join(" ")));
  const items=a.items.filter(x=>match(x.sku+" "+x.name));
  const count=c||item?docs.length:tab==="Contacts"?contacts.length:tab==="Inventory"?items.length:docs.length;
  const statement=docs.filter(x=>x.currency===currency&&x.state==="issued");
  const numbers=report(reports?{...a,documents:docs}:a,currency,project,branch);
  const list=<><div className="row"><h3>{summary&&!details?"Recent documents":"Documents"}</h3>
    {docs.length>0&&<button onClick={()=>download([["Number","Party","Date","Due","Currency","Total","Paid","Status"],...docs.map(x=>[x.number,x.body.contact,x.issued,x.due,x.currency,(x.total/100).toFixed(2),(x.paid/100).toFixed(2),status(x)])])}>Export CSV</button>}</div>
    {docs.slice(0,limit).map(x=><div key={x.id} className="row entry"><div><button onClick={()=>open(x.id)}>{x.number}</button> {x.body.contact}<p className="muted">{names[x.kind]} · {x.issued}</p></div><strong>{money(x.total,x.currency)}</strong><span className="pill">{status(x)}</span></div>)}</>;
  return <>
  <div className="row"><div><p className="eyebrow">{a.brand} · {a.role}</p><h1>Business books</h1></div><span className="pill">External records only</span></div>
  <nav className="bar">{Object.keys(tabs).filter(t=>t==="Preferences"?a.role==="owner":t!=="Payroll"||reviewer(a.role)).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>navigate(t)}>{t}</button>)}</nav>
  {a.plan!=="standard"&&<p className="alert">Read only. You can still view and export records.</p>}
  {form?<Compose key={form} existing={c} original={d} revise={form==="revise"} kind={form==="revise"?"quote":form} data={a} run={run} busy={busy} cancel={()=>compose("")}/>:details?<><button className="my-4" onClick={()=>{share("");open("");}}>← Back to {tab}</button>
  {link&&d?.kind==="quote"&&d.state==="sent"&&<div className="panel no-print">
  <label>Private quotation link<input value={link} readOnly onFocus={e=>e.target.select()}/></label>
  <p>Anyone with this link can read the quotation terms and respond once. Share privately. A new link cancels the old one.</p>
  <button onClick={()=>navigator.clipboard.writeText(link).then(()=>alert("Link copied.")).catch(()=>alert("Select the link and copy it manually."))}>Copy private link</button>
  </div>}
  {!p&&edit&&d&&["invoice","quote","purchase"].includes(d.kind)&&<div className="bar no-print">
    <button onClick={()=>compose(d.kind)}>Duplicate {names[d.kind].toLowerCase()}</button>
    {d.kind==="quote"&&["draft","sent","rejected"].includes(d.state)&&<button onClick={()=>compose("revise")}>Revise quotation</button>}
  </div>}
  {d?<Document key={id} data={a} d={d} p={p} run={run} open={open}/>:<>
  {c&&<div className="panel"><h2>{c.name}</h2>{c.kind} {c.archived&&"· Archived"}
  <div className="fields">{Object.entries(c.details).filter(([,v])=>v).map(([k,v])=><p key={k}><b>{k}</b><br/>{v}</p>)}</div>
  {currencies.map(cur=>{const total=docs.filter(x=>x.currency===cur&&x.state==="issued").reduce((s,x)=>s+x.total-x.paid,0);return total?<p key={cur}>Outstanding · {money(total,cur)}</p>:null;})}
  <div className="bar"><label>Statement currency<select value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select></label><button disabled={!statement.length} onClick={()=>window.print()}>Print statement</button></div>
  {statement.length>0&&<article className="printable sheet Classic"><h2>{a.brand} · Account statement</h2><p>{c.name} · {currency} · Through {new Date().toISOString().slice(0,10)}</p>
  <table><thead><tr><th>Number</th><th>Total</th><th>Paid</th><th>Open</th></tr></thead><tbody>{statement.map(x=><tr key={x.id}><td>{x.number}<br/>{x.issued}</td><td>{money(x.total,currency)}</td><td>{money(x.paid,currency)}</td><td>{money(x.total-x.paid,currency)}</td></tr>)}</tbody></table>
  <strong>Balance · {money(statement.reduce((s,x)=>s+x.total-x.paid,0),currency)}</strong><p>Prepared with Ravion Business</p></article>}
  {edit&&!c.archived&&<button onClick={()=>compose(c.kind)}>Edit contact</button>}
  {edit&&<button onClick={()=>void run({action:c.archived?"restore":"archive",id})}>{c.archived?"Restore":"Archive"}</button>}</div>}
  {item&&<div className="panel"><h2>{item.name} · {item.sku}</h2>{item.kind==="stock"&&<><p>{item.quantity} on hand · {item.reserved} held · {money(item.valuation,item.currency)} stock value</p>
  {a.movements.filter(m=>m.item===id).map((m,i)=><div key={i} className="entry">{m.created_at.slice(0,10)} · {m.kind} · {m.quantity} {item.unit} · {money(m.cost,item.currency)}</div>)}</>}</div>}
  {list}{!count&&<p>No linked documents.</p>}</>}</>:<>
  <div className="bar my-4">{tabs[tab].filter(k=>edit&&(k!=="payroll"||cashier(a.role))&&a.plan==="standard").map(k=><button key={k} className="primary" onClick={()=>compose(k)}>{k==="settings"?"Edit ":"New "}{names[k].toLowerCase()}</button>)}</div>
  {edit&&tab==="Contacts"&&<Import run={run}/>}
  {(summary||reports)&&<><div className="bar"><label>Reporting currency<select value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select></label>
  {reports&&<><label>Issued from<input type="date" max={until} value={from} onChange={e=>start(e.target.value)}/></label><label>Issued through<input type="date" min={from} value={until} onChange={e=>end(e.target.value)}/></label><label>Project<input value={project} onChange={e=>job(e.target.value)}/></label><label>Branch<input value={branch} onChange={e=>site(e.target.value)}/></label></>}</div>
  <div className="tiles">{(Object.keys(metrics) as (keyof typeof metrics)[]).slice(0,summary?4:undefined).map(k=><div className="tile" key={k}>{metrics[k]}<strong>{money(numbers[k],currency)}</strong></div>)}</div>
  <p className="muted mb-4">{reports?"Current balances for documents matching the issue dates and search":"All time"} · {currency} only · Based on entries visible to you. {reports?"Contribution excludes payroll, capital costs and tax adjustments. Missing costs can overstate profit.":"Document list includes all currencies."}</p>
  {summary&&a.documents.filter(x=>x.repeat_state==="active"&&x.next_issue&&x.next_issue<=new Date().toISOString().slice(0,10)).map(x=><button key={x.id} onClick={()=>open(x.id)}>Monthly invoice due · {x.number}</button>)}
  {summary&&<p className="panel">{a.documents.filter(x=>x.state==="pending").length} awaiting approval · {a.items.filter(x=>x.kind==="stock"&&x.quantity-x.reserved<=x.minimum).length} low stock items</p>}</>}
  {reports&&<Review data={a} docs={docs} currency={currency} open={open} download={download}/>}
  {tab==="Activity"?<div className="panel"><h2>Last 100 actions</h2>{a.history.map((x,i)=><p className="entry" key={i}>{new Date(x.created_at).toLocaleString()} · {x.operation} · {a.documents.find(y=>y.id===x.result)?.number||x.result.slice(0,8)}</p>)}{!a.history.length&&"No activity yet."}</div>:tab==="Preferences"?<div className="panel">{a.preferences.template||"Classic"} · {a.preferences.approval||"Independent"} approval<p>{a.preferences.terms}</p></div>:<>
  <label>Search records<input type="search" value={query} onChange={e=>{search(e.target.value);more(20);}}/></label>
  <div className="panel">{tab==="Contacts"?contacts.slice(0,limit).map(x=><p className="entry" key={x.id}><button onClick={()=>open(x.id)}>{x.name}</button> {x.kind} · {x.archived?"Archived":x.details.email||x.details.phone}</p>):tab==="Inventory"?items.slice(0,limit).map(x=><div className="row entry" key={x.id}><button onClick={()=>open(x.id)}>{x.name}</button>{x.sku} · {money(x.price,x.currency)} / {x.unit} {x.kind==="stock"?x.quantity-x.reserved+" available "+(x.quantity-x.reserved<=x.minimum?"· Low stock":""):x.kind}</div>):list}
  {!count&&<p className="muted my-3">{query?"No matching records.":"No records yet. Start with a contact and an inventory item to prepare a sale."}</p>}</div></>}</>}
  {!d&&!form&&count>limit&&<button onClick={()=>more(limit+20)}>Show more</button>}
  </>;
 }
 return <BusinessShell businessName={data?.brand}><div className="books">
 {error&&<div role="alert" className="alert">{error} {!data&&<button onClick={()=>reload(refresh+1)}>Retry</button>}</div>}
 {data?<fieldset disabled={busy} className="min-w-0">{content(data)}</fieldset>:!error&&<p role="status">Loading business records…</p>}</div></BusinessShell>;
}
