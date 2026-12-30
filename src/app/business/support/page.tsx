"use client";
import {useEffect,useState} from "react";
import {whatsappLink} from "@/lib/contact";
import {BusinessShell} from "@/components/BusinessShell";

type Ticket={id:string;subject:string;body:string;status:string};
type Thread={message:Ticket;replies:{id:string;body:string;author_type:string}[]};
async function request(path="",data?:Record<string,string>){
 const r=await fetch("/api/business-account/support"+path,{cache:"no-store",method:data?"POST":"GET",headers:{"Content-Type":"application/json"},body:data?JSON.stringify(data):undefined});
 if(!r.ok)throw Error("Unable to load this request.");
 return r.json();
}
export default function Support(){
 const [tickets,list]=useState<Ticket[]>([]),[thread,show]=useState<Thread>(),[busy,lock]=useState(false),[status,tell]=useState("");
 const [query,search]=useState(""),[loading,pending]=useState(true),[failed,fail]=useState(false),[attempt,retry]=useState(0);
 const matches=tickets.filter(t=>[t.subject,t.status,t.id].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 useEffect(()=>{let active=true;request().then(x=>{if(!active)return;
   list(x.messages);
   const id=new URLSearchParams(location.search).get("ticket");
   if(id&&!x.messages.some((t:Ticket)=>t.id===id))tell("This request is unavailable in Business.");
   if(id&&x.messages.some((t:Ticket)=>t.id===id))return request("/"+id).then(t=>{if(active)show(t);});}).catch(()=>{if(active)fail(true);}).finally(()=>{if(active)pending(false);});return ()=>{active=false;};},[attempt]);
 async function act(id?:string,form?:HTMLFormElement){
  if(busy||loading)return;
  lock(true);tell("");
  try{
   if(form){
    const data=Object.fromEntries(new FormData(form)) as Record<string,string>;
    if(id)await request("/"+id+"/reply",{body:data.body});
    else id=(await request("",{subject:"Business · "+data.subject,body:data.body,category:data.category})).id;
    if(!thread)search("");form.reset();tell("Message saved.");
   }
   if(id)show(await request("/"+id));
   list((await request()).messages);fail(false);
  }catch{tell("Check your request history before retrying.");}finally{lock(false);}
 }
 return <BusinessShell><div className="rv-head"><div><p className="studio-kicker">BUSINESS / HELP</p><h1>Support desk</h1></div>
 <a className="rv-ctl" href={whatsappLink()} target="_blank" rel="noreferrer">WhatsApp support</a><button className="rv-ctl primary" disabled={busy||loading} onClick={()=>{show(undefined);tell("");}}>New request</button></div>
 <p className="my-4" role="status">{status||"Only include information needed to resolve the issue. Never share a PIN, password or card number."}</p>
 <div className="studio-grid"><section className="rv-surface"><h2>My requests</h2>
 <label>Find a request<input type="search" placeholder="Subject, status or reference" value={query} onChange={e=>search(e.target.value)}/></label>
 {loading?<p role="status">Loading your requests…</p>:failed?<div role="alert">Could not load your requests. <button className="rv-ctl" disabled={busy} onClick={()=>{fail(false);pending(true);retry(n=>n+1);}}>Retry</button></div>:!matches.length&&<p className="my-5">{tickets.length?"No requests match your search.":"No requests to display."}</p>}
 {matches.map(t=><button key={t.id} aria-current={thread?.message.id===t.id} disabled={busy||loading} className="block w-full text-left py-4 border-b break-words" onClick={()=>act(t.id)}>{t.subject}<small className="block">{t.status}</small></button>)}</section>
 <section className="rv-surface"><h2>{thread?.message.subject||"How can we help?"}</h2>
 {thread&&<div className="whitespace-pre-wrap break-words"><p className="py-4">{thread.message.body}</p>{thread.replies.map(x=><p key={x.id} className="border-t py-3"><b>{x.author_type}</b> · {x.body}</p>)}</div>}
 {thread?.message.status!=="closed"&&<form key={thread?.message.id||"new"} onSubmit={e=>{e.preventDefault();void act(thread?.message.id,e.currentTarget);}}>
 {!thread&&<><label>Topic<select name="category"><option value="payments">Payments &amp; billing</option><option value="kyc">Verification &amp; CAC</option><option value="card">Cards</option><option value="other">Other business tools</option></select></label><label>Subject<input required name="subject" maxLength={110}/></label></>}
 <label>Message<textarea name="body" required rows={6} maxLength={3000}/></label>
 <button disabled={busy||loading} className="rv-ctl primary">{thread?"Reply":"Submit request"}</button></form>}</section></div></BusinessShell>;
}
