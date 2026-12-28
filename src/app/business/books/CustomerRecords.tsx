import {useState} from "react";
import {money,currencies} from "@/lib/books/math";
import {customerSummary} from "@/lib/books/contacts";
import {businessFetch} from "@/lib/business/scopedFetch";
import {cashier,type Contact,type Desk} from "@/lib/books/model";
import type {Run} from "./Compose";

export function CustomerRecords({data,c,open,run,refresh}:{data:Desk;c:Contact;open:(id:string)=>void;run:Run;refresh:()=>void}){
 const [busy,lock]=useState(false),[error,warn]=useState("");
 const links=data.contacts.filter(x=>x.merged_into===c.id);
 const targets=data.contacts.filter(x=>x.id!==c.id&&!x.archived&&x.kind==="customer");
 const [selected,select]=useState("");
 const primary=targets.find(x=>x.id===selected);
 const sourceDocs=data.documents.filter(d=>d.contact===c.id);
 const blocked=sourceDocs.some(d=>d.kind==="order"&&!["returned","completed","cancelled"].includes(d.state)||
   d.kind==="invoice"&&d.state==="draft"||d.repeat_state==="active"||d.repeat_state==="paused");
 const finance=cashier(data.role)&&data.plan==="standard";
 const files=data.attachments?.filter(x=>x.contact===c.id)??[];
 async function privateRecord(action:string,input?:string|File){
   if(busy)return;
   lock(true);warn("");
   try{
     const binary=input instanceof File&&!/\.txt$/i.test(input.name);
     if(input instanceof File&&input.size>(binary?2097152:32768))throw Error("Check the attachment size.");
     let value:string|undefined;
     if(input instanceof File&&binary){
       value=await new Promise<string>((resolve,reject)=>{
         const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);
         reader.onerror=()=>reject(Error("Unable to read this file."));reader.readAsDataURL(input);
       });
     }else value=input instanceof File?await input.text():input;
     const res=await businessFetch("/api/business/books",{method:"POST",headers:{"Content-Type":"application/json"},
       body:JSON.stringify({action,binary,id:c.id,revision:c.revision,...(action==="readFile"?{file:value}:{value})})});
     const result=await res.json();
     if(!res.ok)throw Error(result.error||"Request unavailable.");
     if(action!=="readFile"){refresh();return;}
     const a=document.createElement("a");
     const content=result.mime?Uint8Array.from(atob(result.content),ch=>ch.charCodeAt(0)):result.content;
     a.href=URL.createObjectURL(new Blob([content],{type:result.mime||"text/plain;charset=utf-8"}));
     a.download="customer-record"+(result.mime==="application/pdf"?".pdf":result.mime==="image/png"?".png":result.mime==="image/jpeg"?".jpg":".txt");a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   }catch(e){warn(e instanceof Error?e.message:"Refresh the record and try again.");}
   finally{lock(false);}
 }
 return <section className="no-print">
   {c.assigned_employee&&<p>Assigned employee · {data.assignees?.find(e=>e.id===c.assigned_employee)?.full_name||"Unavailable"}</p>}
   {c.merged_into&&<button onClick={()=>open(c.merged_into!)}>Open primary customer</button>}
   {links.map(x=><p key={x.id}>Includes records from <button onClick={()=>open(x.id)}>{x.name}</button></p>)}
   {finance&&<details className="entry"><summary>Private records · Finance only</summary>
     {error&&<p role="alert">{error}</p>}
     <fieldset disabled={busy}>
       <p>Tax ID · {c.tax_suffix?"Ending "+c.tax_suffix:"None saved"}</p>
       {!c.archived&&<>
         <form className="bar" onSubmit={e=>{
           e.preventDefault();
           if(confirm("Save this tax identifier? Only the last four characters will be shown."))void privateRecord("saveTax",String(new FormData(e.currentTarget).get("tax")));
         }}>
           <label>{c.tax_suffix?"Replace":"Add"} tax ID<input type="password" autoComplete="off" name="tax" minLength={7} maxLength={40} required/></label>
           <button>Save tax ID</button>
           {c.tax_suffix&&<button type="button" onClick={()=>{if(confirm("Remove this tax identifier?"))void privateRecord("clearTax");}}>Remove tax ID</button>}
         </form>
         <form onSubmit={e=>{
           e.preventDefault();
           const file=new FormData(e.currentTarget).get("attachment");
           if(file instanceof File)void privateRecord("addFile",file);
         }}>
           <label>Private attachment · PDF, PNG or JPEG up to 2 MB, text up to 32 KB<input type="file" accept=".txt,text/plain,image/png,image/jpeg,application/pdf" name="attachment" required/></label>
           <button>Save attachment</button>
         </form>
       </>}
       {files.map(f=><p key={f.id}><button onClick={()=>void privateRecord("readFile",f.id)}>Download {f.mime} · {new Date(f.created_at).toLocaleString()} · {f.size_bytes} bytes</button></p>)}
     </fieldset>
   </details>}
   {c.kind==="customer"&&finance&&!c.archived&&!links.length&&targets.length>0&&<details className="entry">
     <summary>Link a duplicate customer</summary>
     <p>Archive this profile and include its history on the primary customer’s statement. Existing documents stay unchanged. Private links and reminders for this profile will stop.</p>
     <form className="duplicate-review" onSubmit={e=>{
       e.preventDefault();
       const target=primary;
       if(!blocked&&target&&confirm("Archive "+c.name+" and permanently link its records to "+target.name+"?"))
         void run({action:"mergeCustomer",id:c.id,revision:c.revision,target:target.id,targetRevision:target.revision});
     }}>
       <label>Primary customer<select name="primary" required value={selected} onChange={e=>select(e.target.value)}><option value="">Choose customer</option>
         {targets.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
       {primary&&<div key={primary.id+"-"+primary.revision+"-"+c.revision}>
         <div className="fields">{[c,primary].map(p=>{
           const aliases=data.contacts.filter(x=>x.merged_into===p.id).map(x=>x.id);
           const docs=data.documents.filter(d=>d.contact===p.id||aliases.includes(d.contact));
           const shared=docs.filter(d=>d.shared).length;
           return <div className="entry" key={p.id}><small>{p===c?"Archive":"Keep active"}</small><h3>{p.name}</h3>
             <p>{p.details.email||"No email"}<br/>{p.details.phone||"No phone"}</p>
             <p>{docs.length} document{docs.length===1?"":"s"} · {shared} shared link{shared===1?"":"s"}</p>
             {currencies.filter(code=>docs.some(d=>d.currency===code&&d.kind==="invoice"&&d.state==="issued")).map(code=>
               <p key={code}>Outstanding · {money(customerSummary(data.documents,data.payments,p.id,code,aliases).outstanding,code)}</p>)}
           </div>;
         })}</div>
         {blocked?<p role="alert">Finish open sales orders and invoice drafts, and stop active or paused schedules on the duplicate first.</p>:
           <><label><input type="checkbox" required/> I checked both profiles and their financial history.</label>
           <button>Link records</button></>}
       </div>}
     </form>
   </details>}
 </section>;
}
