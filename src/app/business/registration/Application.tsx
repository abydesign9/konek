import {useState} from "react";
import {money} from "@/lib/books/math";
import {corrections,visible,ticketStates,transitions,type Detail,type State,type Field,type Answers} from "@/lib/registration/model";
import type {Run} from "./Builder";

function Inputs({f,value,change}:{f:Field;value:string;change:(s:string)=>void}){
 const props={value,onChange:(e:{target:{value:string}})=>change(e.target.value),maxLength:f.limit||2000};
 const label=f.label+(f.required?" *":"");
 if(["declaration","checkbox"].includes(f.type))return <label><input type="checkbox" checked={value==="yes"} onChange={e=>change(e.target.checked?"yes":"")}/>{label}</label>;
 if(f.type==="radio")return <fieldset><legend>{label}</legend>{f.choices?.map(x=><label key={x}><input type="radio" name={f.key} checked={value===x} onChange={()=>change(x)}/>{x}</label>)}</fieldset>;
 if(["directors","proprietors","shareholders"].includes(f.type)){
   const people=value.split("\n");
   return <fieldset><legend>{label}</legend>{people.map((p,i)=><label key={i}>{i+1}. {f.type==="shareholders"?"Name | percentage":"Full name"}
     <input value={p} onChange={e=>change(people.map((x,j)=>j===i?e.target.value:x).join("\n"))}/></label>)}
     <button type="button" onClick={()=>change(value+"\n")}>Add another</button>
     {people.length>1&&<button type="button" onClick={()=>change(people.slice(0,-1).join("\n"))}>Remove last</button>}</fieldset>;
 }
 return <label>{label}
   {f.type==="select"?<select value={value} onChange={props.onChange}><option value="">Choose</option>{f.choices?.map(x=><option key={x}>{x}</option>)}</select>:
    ["address","textarea"].includes(f.type)?<textarea {...props}/>:<input {...props} type={["percentage","currency"].includes(f.type)?"number":f.type} step="any"/>}
 </label>;
}
const date=(v:string)=>new Date(v).toLocaleString("en-GB");
export function Application({data,d,staff,run,download}:{data:State;d:Detail;staff:boolean;run:Run;download:(file?:string,preview?:boolean)=>void}){
 const [answers,change]=useState<Answers>(d.answers??{});
 const [review,show]=useState(false),[progress,set]=useState(""),[target,select]=useState("");
 const can=(...roles:string[])=>roles.some(r=>data.grants.includes(r));
 const manager=can("manage","process"),support=manager||can("support"),editable=!staff&&["Draft","Awaiting documents",...corrections].includes(d.stage);
 const fields=d.config.fields.filter(f=>visible(f,answers));
 const stageChoices=[...(transitions[d.stage]??[]),...(["Under internal review","Ready for filing","Resubmitted","Under CAC review","Application received"].includes(d.stage)?["Additional information required","Document correction required","Rejected"]:[])].filter(s=>!d.config.disabledStages?.includes(s));
 function form(action:string,extra:Record<string,unknown>={}){
   return (e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();void run({...Object.fromEntries(new FormData(e.currentTarget)),...extra,action});};
 }
 function upload(category:string,slot?:string){
   return <form className="bar" onSubmit={e=>{
     e.preventDefault();
     const f=new FormData(e.currentTarget),file=f.get("file");
     if(!(file instanceof File)||!file.size||file.size>2097152)return set("Select a PDF, PNG or JPEG up to 2 MB.");
     const reader=new FileReader();
     reader.onprogress=event=>set("Reading file · "+Math.round(event.loaded/file.size*100)+"%");
     reader.onerror=()=>set("Could not read this file.");
     reader.onload=()=>{set("Saving private document…");void run({action:"upload",category,slot:slot??f.get("slot"),data:String(reader.result).split(",")[1]}).finally(()=>set(""));};
     reader.readAsDataURL(file);
   }}>
     {!slot&&<label>Document label<input name="slot" required maxLength={100}/></label>}
     <label>{slot||"File"}<input type="file" name="file" accept="application/pdf,image/jpeg,image/png" required/></label>
     <button>Upload {category==="customer"?"document":category}</button>
   </form>;
 }
 const officers=<><option value="">Choose officer</option>{data.officers.map(o=><option value={o.id} key={o.id}>{o.role} · {o.id.slice(0,8)}</option>)}</>;
 return <>
 <div className="tiles">{Object.entries({"Application":"CAC-"+d.number,"Current stage":d.stage,"Quoted total":money(d.total,"NGN"),"Payment":d.payment}).map(([k,v])=><div className="tile" key={k}>{k}<strong>{v}</strong></div>)}</div>
 <div className="columns"><div>
 <section className="panel"><p className="eyebrow">{d.code} · Form version {d.version}</p><h2>{d.config.name}</h2>
 <p>{d.config.instructions}</p><p>Requirements · {d.config.requirements}</p>
 <p className="muted">Estimated processing · {d.config.duration}</p>
 {editable&&<p className="notice">Save your draft before uploading documents. Never share passwords or authentication codes.</p>}
 {d.answers&&fields.filter(f=>f.type!=="file").map((f,i,list)=><div key={f.key}>
   {list[i-1]?.section!==f.section&&<h3 className="entry">{f.section}</h3>}
   {editable&&!review?<Inputs f={f} value={answers[f.key]??""} change={v=>change({...answers,[f.key]:v})}/>:<p className="detail"><b>{f.label}</b> · {answers[f.key]||"—"}</p>}
 </div>)}
 {d.submitted&&<details><summary>Original submission</summary>{Object.entries(d.submitted).map(([key,v])=><p key={key}>{key} · {v}</p>)}</details>}
 {editable&&<><p>{d.config.terms}</p><div className="bar">
   <button onClick={()=>void run({action:"save",answers})}>Save draft</button>
   <button onClick={()=>show(!review)}>{review?"Edit answers":"Review application"}</button>
   {review&&<button className="primary" onClick={()=>{if(confirm("Accept the terms and quoted price of "+money(d.total,"NGN")+" and submit to Konek for review?"))void run({action:"submit",answers,consent:true});}}>Agree and submit</button>}
 </div></>}
 </section>
 <section className="panel"><h2>Document centre</h2>
 {editable&&fields.filter(f=>f.type==="file").map(f=><div key={f.key}><b>{f.label} · {f.required?"Required":"Optional"}</b>{upload("customer",f.key)}</div>)}
 {editable&&<details open={d.code==="VERIFICATION"}><summary>Additional document or replacement</summary>{upload("customer")}</details>}
 {manager&&d.payment==="Confirmed"&&<details><summary>Filing evidence and completed documents</summary><p>Use the exact stage as the evidence label. Label the certificate “Certificate”.</p>{upload("evidence")}{upload("official")}</details>}
 {progress&&<p role="status">{progress}</p>}
 {!d.files.length&&<p className="muted">No accessible documents yet.</p>}
 {d.files.map(f=><div className="entry" key={f.id}><b>{f.slot} · v{f.version}</b> · {f.status}
   <p>{f.category} · {date(f.created_at)}</p><div className="bar">
     {f.mime.startsWith("image/")&&<button onClick={()=>download(f.id,true)}>Preview image</button>}
     <button onClick={()=>download(f.id)}>Download</button></div>
   {can("verify")&&f.status==="Pending"&&f.category!=="message"&&!d.files.some(x=>x.category===f.category&&x.slot===f.slot&&x.version>f.version)&&<form className="bar" onSubmit={form("review",{file:f.id})}>
    <label>Decision<select name="status"><option>Approved</option><option>Rejected</option></select></label>
    <label>Reason<input required name="message"/></label><button>Save review</button></form>}
 </div>)}
 {can("verify")&&d.code==="VERIFICATION"&&d.stage==="Under internal review"&&<button onClick={()=>void run({action:"finishProof"})}>Complete evidence review</button>}
 {manager&&!!d.files.length&&<button onClick={()=>download()}>Download private package</button>}
 </section>
 {(support||!staff)&&<section className="panel"><h2>Messages and assistance</h2>
 <form onSubmit={form("message")}><label>Message<textarea name="message" required maxLength={2000}/></label><button>Send message</button></form>
 <details><summary>Attach a document</summary>{upload("message")}</details>
 {staff&&<><form onSubmit={form("note")}><label>Private staff note<textarea required name="message"/></label><button>Save private note</button></form>
 {d.config.templates?.map(t=><button key={t} onClick={()=>{if(confirm("Send this response?"))void run({action:"message",message:t});}}>{t}</button>)}</>}
 </section>}
 </div><div>
 <section className="panel"><h2>Progress and messages</h2><div className="track">
 {d.events.slice().reverse().map(e=><div key={e.id} className="step"><b>{e.internal?"Private note":e.staff?"Registration team":"Applicant"} · {e.stage}</b>
 <p className="detail">{e.message||e.kind}</p><small>{date(e.created_at)}</small></div>)}
 </div></section>
 {can("manage")&&<form className="panel" onSubmit={form("assign")}><h3>Assign or transfer</h3><label>Officer<select name="officer" defaultValue={d.officer??""} required>{officers}</select></label><button>Assign officer</button></form>}
 {manager&&d.payment==="Confirmed"&&stageChoices.length>0&&<form className="panel" onSubmit={form("advance")}><h3>Update registration</h3>
 <label>Next stage<select name="stage" required value={target} onChange={e=>select(e.target.value)}><option value="">Choose stage</option>{stageChoices.map(x=><option key={x}>{x}</option>)}</select></label>
 {["Submitted to CAC","Registration approved","Name approved"].includes(target)&&<label>Official reference<input name="reference" required/></label>}
 {target==="Registration approved"&&<><label>Registered name<input name="name" required/></label><label>Number<input name="number" required/></label><label>Registration date<input type="date" name="date" required/></label></>}
 <label>Update or correction request<textarea name="message" required/></label><button>Record status</button></form>}
 <section className="panel"><h2>Payment history</h2><p>Live payments are disabled. No funds move in this workspace.</p>
 {d.payments.map(p=><p className="entry" key={p.reference}>{date(p.created_at)} · {p.kind} · {money(p.amount,"NGN")} · {p.reference}{p.kind==="Confirmed"&&<button onClick={()=>{const a=document.createElement("a");a.download="test-receipt.txt";a.href=URL.createObjectURL(new Blob([["Test receipt · No funds transferred","CAC-"+d.number,d.config.name,p.reference,p.created_at,money(p.amount,"NGN"),d.payment].join("\n")],{type:"text/plain"}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}}>Save test receipt</button>}</p>)}
 {can("finance")&&data.fixture&&["Awaiting payment","Refund pending"].includes(d.stage)&&<form onSubmit={form("payment",{amount:d.total})}>
 <label>Test result<select name="status">{(d.stage==="Refund pending"?["Refunded"]:["Pending","Failed","Confirmed"]).map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Test reference<input name="reference" required placeholder="TEST-…"/></label><button>Reconcile test payment</button></form>}
 {!staff&&d.payment==="Confirmed"&&!["Completed","Registration approved","Certificate processing","Documents available","Refund pending"].includes(d.stage)&&<form onSubmit={form("refund")}><label>Refund reason<input name="message" required/></label><button>Request refund</button></form>}
 {!staff&&["Draft","Awaiting documents","Awaiting payment"].includes(d.stage)&&["Unpaid","Failed"].includes(d.payment)&&<form onSubmit={form("cancel")}><label>Cancellation reason<input name="message" required/></label><button>Cancel application</button></form>}
 {!staff&&d.stage==="Completed"&&data.identity?.verification==="Awaiting authorisation"&&<button className="primary" onClick={()=>{if(confirm("Request financial verification? This does not open an account or transfer funds."))void run({action:"authorise",consent:true});}}>Request business verification</button>}
 </section>
 {(support||!staff)&&<section className="panel"><h2>Complaints</h2>
 {!staff&&<form onSubmit={form("complaint")}>
 <label>Category<select name="category">{d.config.categories.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Subject<input name="subject" required/></label><label>What happened?<textarea name="message" required/></label><button>Open complaint</button></form>}
 {d.tickets.map(t=><div className="entry" key={t.number}><b>#{t.number} · {t.status} · {t.subject}</b><p>{t.description}</p><p>{t.resolution}</p>
 {(staff||["Resolved","Closed"].includes(t.status))&&<form onSubmit={form("ticket",{ticket:t.number,...(!staff?{status:"Reopened"}:{})})}>
 {staff&&<><label>Status<select name="status" defaultValue={t.status}>{ticketStates.map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Priority<select name="priority" defaultValue={t.priority}><option>Normal</option><option>High</option><option>Urgent</option></select></label>
 <label>Assigned officer<select name="officer" defaultValue={t.officer??""}>{officers}</select></label></>}
 <label>Response<textarea name="message" required/></label><button>{staff?"Update complaint":"Reopen complaint"}</button></form>}
 </div>)}</section>}
 </div></div></>;
}
