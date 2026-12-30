"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {businessFetch,workspaceExport} from "@/lib/business/scopedFetch";
import {money} from "@/lib/books/math";
import {csv} from "@/lib/books/report";
import type {State,CaseRow} from "@/lib/registration/model";
import {Builder} from "@/app/business/registration/Builder";
import {Application} from "@/app/business/registration/Application";

function save(blob:Blob,name:string){
 const a=document.createElement("a");a.download=name;a.href=URL.createObjectURL(blob);
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
async function request(staff:boolean,body:Record<string,unknown>){
 const init={method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store" as const};
 const res=await (staff?fetch("/api/admin/registration",init):businessFetch("/api/business/registration",init));
 const json=await res.json();
 if(!res.ok)throw Error(json.error||"Refresh the registration centre.");
 return json;
}
function Dashboard({data,staff,open}:{data:State;staff:boolean;open:(id:string)=>void}){
 const [query,search]=useState(""),[from,start]=useState(""),[until,end]=useState(""),[sort,order]=useState("Latest");
 const [category,filter]=useState(""),[officer,assign]=useState("");
 const [view,selectView]=useState("All");
 const views:Record<string,(a:CaseRow)=>boolean>={
   All:()=>true,Unread:a=>a.unread>0,"Open complaints":a=>a.open_tickets>0,"Awaiting payment":a=>a.stage==="Awaiting payment"
 };
 const matching=data.cases.filter(a=>(!from||a.created_at.slice(0,10)>=from)&&(!until||a.created_at.slice(0,10)<=until)&&(!category||a.code===category)&&(!officer||a.officer===officer)&&
   [a.number,"CAC-"+a.number,a.payment,a.stage,a.code,data.services.find(s=>s.code===a.code)?.config.name,a.officer].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 const cases=matching.filter(views[view]);
 if(sort==="Oldest")cases.reverse();
 if(sort==="Highest price")cases.sort((a,b)=>b.total-a.total);
 const paid=cases.filter(a=>a.payment==="Confirmed"),completed=cases.filter(a=>a.stage==="Completed");
 const sum=(f:(a:CaseRow)=>number)=>cases.reduce((s,a)=>s+f(a),0);
 const finance=(key:keyof NonNullable<CaseRow["price"]>)=>money(paid.reduce((s,a)=>s+(a.price?.[key]??0),0),"NGN");
 return <section className="panel" id="application-list">
  <div className="row"><h2>{staff?"Application queue":"My applications"}</h2><button onClick={()=>open("")}>Refresh</button></div>
  {staff&&<>
   <div className="fields">
    <label>Search<input value={query} placeholder="Number, stage or payment" onChange={e=>search(e.target.value)}/></label>
    <label>From<input type="date" value={from} onChange={e=>start(e.target.value)}/></label>
    <label>Through<input type="date" value={until} onChange={e=>end(e.target.value)}/></label>
    <label>Service<select value={category} onChange={e=>filter(e.target.value)}><option value="">All services</option>{data.services.map(s=><option key={s.code} value={s.code}>{s.config.name}</option>)}</select></label>
    <label>Officer<select value={officer} onChange={e=>assign(e.target.value)}><option value="">All officers</option>{Array.from(new Set(data.cases.map(a=>a.officer))).map(o=>o&&<option key={o}>{o}</option>)}</select></label>
    <label>Sort<select value={sort} onChange={e=>order(e.target.value)}><option>Latest</option><option>Oldest</option><option>Highest price</option></select></label>
   </div>
   <div className="tiles">{Object.entries({"Applications":cases.length,"Confirmed":paid.length,"Completed":completed.length,
    "Open complaints":sum(a=>a.open_tickets),"Past response target":sum(a=>a.overdue_tickets??0),"Awaiting payment":cases.filter(a=>a.stage==="Awaiting payment").length,"Unread updates":sum(a=>a.unread),"Rejected":cases.filter(a=>a.stage==="Rejected").length,
    "Completion rate":cases.length?Math.round(100*completed.length/cases.length)+"%":"—",
    "Mean days to completion":completed.length?(completed.reduce((n,a)=>n+Date.parse(a.completed_at!)-Date.parse(a.created_at),0)/86400000/completed.length).toFixed(1):"—"
   }).map(([k,v])=><div className="tile" key={k}>{k}<strong>{v}</strong></div>)}</div>
   <details><summary>Service and officer breakdown</summary>
     {Array.from(new Set(cases.map(a=>a.code))).map(code=><p key={code}>{code} · {cases.filter(a=>a.code===code).length} applications</p>)}
     {Array.from(new Set(cases.map(a=>a.officer))).map(id=><p key={id||"none"}>{id?.slice(0,8)??"Unassigned"} · {completed.filter(a=>a.officer===id).length} completed of {cases.filter(a=>a.officer===id).length}</p>)}
     {cases.filter(a=>a.resolution_hours!=null).map(a=><p key={a.id}>CAC-{a.number} · Mean complaint resolution {a.resolution_hours?.toFixed(1)} hours</p>)}
   </details>
   {data.grants.some(g=>["manage","finance","audit"].includes(g))&&<>
     <p>Confirmed test records only · Government {finance("government")} · Service revenue {finance("service")} · Direct costs {finance("direct")} · Payment costs {finance("expense")} · Contribution {finance("contribution")} · Refunds {money(sum(a=>a.payment==="Refunded"?a.total:0),"NGN")}</p>
     <button onClick={()=>save(new Blob([csv([["Number","Service","Stage","Payment","NGN","Created"],...cases.map(a=>[a.number,a.code,a.stage,a.payment,(a.total/100).toFixed(2),a.created_at])])],{type:"text/csv"}),"registration.csv")}>Export filtered records</button>
   </>}
  </>}
  {!staff&&data.cases.length>0&&<input type="search" aria-label="Search applications" value={query} placeholder="Find an application by number, stage or payment" onChange={e=>search(e.target.value)}/>}
  {data.cases.length>0&&<div className="rv-actions my-3" role="group" aria-label="Application filters">
    {Object.entries(views).map(([name,test])=><button key={name} className={view===name?"primary":""} aria-pressed={view===name} onClick={()=>selectView(name)}>{name} ({matching.filter(test).length})</button>)}
    <button onClick={()=>{search("");start("");end("");order("Latest");filter("");assign("");selectView("All");}}>Clear filters</button>
  </div>}
  {!cases.length&&<p className="muted">{data.cases.length?"No matching applications.":"No applications to show."}</p>}
  <div className="rv-case-list">
  {cases.map(a=><div className="rv-case" key={a.id}><div>
    <h3>{data.services.find(s=>s.code===a.code)?.config.name||a.code}</h3>
    <p className="eyebrow">{a.code} · CAC-{a.number}</p><b>{a.stage}</b>
    <p className="muted">{a.payment} · {!a.total&&a.code!=="VERIFICATION"?"Price pending":money(a.total,"NGN")} · Updated {a.updated_at.slice(0,10)}</p></div>
    {a.unread>0&&<span className="pill">{a.unread} unread</span>}
    <p>Officer · {a.officer?"Assigned":"Unassigned"}</p>
    <button onClick={()=>open(a.id)}>View application →</button></div>)}</div>
 </section>;
}
function PrivateImage({file,close}:{file:Blob;close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const container=useRef<HTMLDivElement>(null);
 useEffect(()=>{
   const screen=dialog.current,host=container.current;
   if(!screen||!host)return;
   const url=URL.createObjectURL(file);
   const image=new Image();
   image.alt="Registration document";
   image.className="block max-h-[65vh] max-w-full mx-auto object-contain";
   image.onerror=()=>{host.textContent="Could not preview the image. Close and try downloading the file.";};
   image.src=url;
   host.replaceChildren(image);
   screen.showModal();
   const timer=window.setTimeout(()=>screen.close(),60000);
   return ()=>{
     clearTimeout(timer);image.onerror=null;host.replaceChildren();URL.revokeObjectURL(url);
   };
 },[file]);
 return <dialog ref={dialog} onClose={close} aria-label="Document preview" className="m-auto w-[94vw] max-w-2xl rounded-2xl bg-white p-5 text-indigo backdrop:bg-black/40">
   <div className="rv-spread"><h2>Document preview</h2><button onClick={()=>dialog.current?.close()} type="button">Close preview</button></div>
   <div ref={container} className="my-4"/>
   <p className="text-sm">Private document · Closes automatically after one minute.</p>
 </dialog>;
}
export default function Centre({staff}:{staff:boolean}){
 const [data,set]=useState<State>(),[busy,lock]=useState(false),[error,warn]=useState(""),[builder,edit]=useState("");
 const [image,previewImage]=useState<Blob>();
 const active=useRef(true);
 useEffect(()=>{
   active.current=true;
   let current=true;
   request(staff,{}).then(s=>{if(current)set(s);}).catch(e=>{if(current)warn(e.message);});
   return ()=>{active.current=false;current=false;};
 },[staff]);
 const d=data?.detail,identity=data?.identity;
 async function run(command:Record<string,unknown>){
   if(busy)return;
   lock(true);warn("");
   try{
     const result=command.action?await request(staff,{id:d?.id,revision:d?.revision,...command}):command;
     const next=await request(staff,{id:result.id||undefined});
     if(active.current){set(next);edit("");window.scrollTo(0,0);}
   }catch(e){warn(e instanceof Error?e.message:"Refresh and try again.");window.scrollTo(0,0);}
   finally{lock(false);}
 }
 async function download(file?:string,preview=false){
   warn("");
   try{
     const load=async()=>{
       const official=!staff&&file&&d?.files.some(x=>x.id===file&&x.category==="official");
       const grant=official?(await request(false,{action:"documentAccess",file,id:d?.id})).grant:undefined;
       return request(staff,{action:file?"download":"package",file,id:d?.id,grant});
     };
     const result=staff?await load():await workspaceExport(document.querySelector<HTMLElement>("[data-business-scope]")?.dataset.businessScope,load);
     if(!result||!active.current)return;
     if(!file)return save(new Blob([JSON.stringify(result)],{type:"application/json"}),"private-application.json");
     const f=result.contents[0];
     const blob=new Blob([Uint8Array.from(atob(f.data),s=>s.charCodeAt(0))],{type:f.mime});
     if(preview&&["image/jpeg","image/png"].includes(f.mime)){
       previewImage(blob);
     }else save(blob,"document-"+f.version+(f.mime==="application/pdf"?".pdf":f.mime==="image/png"?".png":".jpg"));
   }catch{warn("Document unavailable. Refresh and check your permissions.");}
 }
 return <section className="books registration" aria-label="CAC registration">
   <div className="rv-control-title">
     <div className="row"><span className="eyebrow">{staff?"Registration operations":"Ravion Business"}</span><span className="pill">Assisted registration</span></div>
     <h1>{staff?"CAC applications":"Application centre"}</h1>
     <p>{staff?"Review applications, check evidence and answer customer questions.":"Apply here, track each review and collect your approved documents."}</p>
   </div>
   {error&&<div className="alert" role="alert">{error} <button onClick={()=>void run({id:d?.id})}>Reload</button></div>}
   {!data&&!error&&<p role="status">Loading registration records…</p>}
   {data?.fixture&&<p className="notice" role="status">Test workspace. Use fictional details and sample files only. Payments, provider reviews and CAC filings are simulated.</p>}
   {data&&<fieldset disabled={busy}>
    {!d&&<nav className="rv-links mb-4" aria-label="Registration sections">
     <a href="#application-list">{staff?"Application queue":"My applications"}</a>
     {(!staff||data.grants.includes("manage"))&&<a href="#services">Registration services</a>}
     {!staff&&<Link href="/business/support">Get support</Link>}
    </nav>}
    {identity&&<div className="panel row"><div><p className="eyebrow">{identity.management_only?"Trading name":"Business profile"}</p>
      <h2>{identity.brand_name||identity.legal_name}</h2>
      <p>{identity.management_only?"Verified personal name":"Submitted legal name"} · {identity.legal_name}</p>
      {identity.registered_name&&<p>Registered · {identity.registered_name} · {identity.registration_number} · {identity.verification}</p>}
      <p className="muted">Registration and banking approval are separate. Live payments are disabled.</p>
    </div></div>}
    {d?<><button onClick={()=>void run({})}>← All applications</button>
      <Application key={d.id+d.revision} data={data} d={d} staff={staff} run={run} download={download}/></>:<>
      {identity&&!identity.management_only&&identity.kyb_status==="pending"&&!data.cases.some(a=>a.code==="VERIFICATION")&&<button className="primary" onClick={()=>void run({action:"existingProof"})}>Add business verification documents</button>}
      {!staff&&<div className="panel row"><div><h2>New application</h2>
       <p>{identity?.management_only&&!identity.registered_name?"Choose a service to review its terms and start a draft.":"This workspace already has a registration profile. Check your existing application or switch to an eligible trading name."}</p></div>
       <a className="rv-ctl primary" href="#services">{identity?.management_only&&!identity.registered_name?"Create new CAC application":"View services"}</a></div>}
      <Dashboard data={data} staff={staff} open={id=>void run({id})}/>
      {(!staff||data.grants.includes("manage"))&&<>
       <div className="row my-4" id="services"><h2>Registration services</h2>{!staff&&<button onClick={()=>void run({})}>Refresh prices and availability</button>}{staff&&<button onClick={()=>edit("new")}>Add service</button>}</div>
       <div className="cards">{data.services.map(s=><section className="panel" key={s.code}>
        <div className="row"><p className="eyebrow">{s.config.category}</p><span className="pill">{s.enabled?"Open":"Applications paused"}</span></div>
        <h2>{s.config.name}</h2>
        {s.enabled?<><p>{s.config.description}</p><h3>{money(s.total,"NGN")} · {s.config.duration}</h3>
         <details><summary>Eligibility, requirements and terms</summary><p>{s.config.eligibility}</p><p>{s.config.requirements}</p>
          {s.config.fields.filter(f=>f.type==="file"&&!f.archived&&!f.disabled).map(f=><p key={f.key}>{f.label} · {f.required?"Required":"Optional"}</p>)}
          <p>{s.config.terms}</p></details></>:<p className="muted">Prepare and save your details now. Filing and payment require published fees.</p>}
        {staff?<button onClick={()=>edit(s.code)}>Pricing, intake &amp; form</button>:(s.enabled||["BN","LTD"].includes(s.code))&&identity?.management_only&&!identity.registered_name&&<button className="primary" onClick={()=>void run({action:"start",code:s.code,version:s.version,draftOnly:!s.enabled})}>{s.enabled?"Start application":"Prepare draft"}</button>}
       </section>)}</div>
       {staff&&builder&&<Builder key={builder} service={data.services.find(s=>s.code===builder)} run={run}/>}
      </>}
    </>}
   </fieldset>}
   {image&&<PrivateImage file={image} close={()=>previewImage(undefined)}/>}
 </section>;
}
