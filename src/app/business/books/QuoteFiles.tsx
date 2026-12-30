import {useState} from "react";
import {businessFetch} from "@/lib/business/scopedFetch";
import type {QuoteFile,Doc} from "@/lib/books/model";
import type {Run} from "./Compose";

export function QuoteFiles({d,files,run,editable}:{d:Doc;files:QuoteFile[];run:Run;editable:boolean}){
 const [error,warn]=useState(""),[busy,lock]=useState(false);
 const [selected,pick]=useState<File>(),[share,allow]=useState(false);
 const text=!!selected&&/\.txt$/i.test(selected.name);
 const draft=editable&&d.state==="draft";
 async function add(form:FormData){
   const file=form.get("attachment");
   if(!(file instanceof File)||!file.size)return warn("Choose a file.");
   const binary=!/\.txt$/i.test(file.name);
   if(file.size>(binary?2097152:32768))return warn("This file exceeds the limit.");
   if(binary&&form.has("shared"))return warn("Only plain text may be shared with a buyer.");
   lock(true);warn("");
   try{
     const value=binary?await new Promise<string>((resolve,reject)=>{
       const reader=new FileReader();reader.onerror=()=>reject(Error());reader.onload=()=>resolve(String(reader.result).split(",")[1]);
       reader.readAsDataURL(file);
     }):await file.text();
     await run({action:"addQuoteFile",id:d.id,label:form.get("label"),value,binary,shared:form.has("shared")});
   }catch{warn("Unable to read this file.");}finally{lock(false);}
 }
 async function download(file:QuoteFile){
   lock(true);warn("");
   try{
     const response=await businessFetch("/api/business/books",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":crypto.randomUUID()},
       body:JSON.stringify({action:"readQuoteFile",id:d.id,file:file.id})});
     if(!response.ok)throw Error();
     const result=await response.json();
     const bytes=file.mime==="text/plain"?result.content:Uint8Array.from(atob(result.content),c=>c.charCodeAt(0));
     const node=document.createElement("a");
     node.href=URL.createObjectURL(new Blob([bytes],{type:"application/octet-stream"}));
     node.download=d.kind+"-"+d.number+(file.mime==="text/plain"?".txt":file.mime==="image/jpeg"?".jpg":file.mime==="image/png"?".png":".pdf");
     node.click();setTimeout(()=>URL.revokeObjectURL(node.href),1500);
   }catch{warn("Unable to download. Check your workspace and file access.");}finally{lock(false);}
 }
 if(!draft&&!files.length)return null;
 return <fieldset className="panel no-print" disabled={busy}>
   <h3>{d.kind==="invoice"?"Invoice":"Quotation"} attachments</h3>
   <p className="muted">Files are fixed when the document is issued. Revisions start with an empty file list.</p>
   {files.map(file=><div key={file.id} className="row entry">
     <div><strong>{file.label}</strong><p>{file.shared?"Shared with the buyer":"Internal only"} · {Math.ceil(file.size_bytes/1024)} KB</p></div>
     <div className="bar"><button onClick={()=>void download(file)}>Download</button>
       {draft&&<button onClick={()=>{if(confirm("Withdraw this attachment from the draft?"))void run({action:"withdrawQuoteFile",id:d.id,file:file.id});}}>Withdraw</button>}</div>
   </div>)}
   {draft&&<form onSubmit={e=>{e.preventDefault();void add(new FormData(e.currentTarget));}}>
     <div className="fields"><label>File label<input name="label" required maxLength={90}/></label>
       <label>Choose a file<input name="attachment" onChange={e=>{pick(e.currentTarget.files?.[0]);allow(false);warn("");}} type="file" required accept=".txt,.pdf,.png,.jpg,.jpeg"/></label></div>
     <p className="muted">Text up to 32 KB. PDF, JPEG and PNG up to 2 MB are internal and unscanned. Only open files from a trusted source.</p>
     {selected&&<p role="status">{Math.ceil(selected.size/1024)} KB · {selected.size>(text?32768:2097152)?"File exceeds the limit":share?"Visible on the buyer link":"Internal only"}</p>}
     {text&&<label className="my-3"><input name="shared" checked={share} onChange={e=>allow(e.target.checked)} type="checkbox"/>Include this text file on the private buyer link</label>}
     <p className="muted">Up to eight uploads per draft, including withdrawn files.</p>
     <button disabled={!selected?.size||selected.size>(text?32768:2097152)} className="primary">Attach file</button>
   </form>}
   {error&&<p className="alert" role="alert">{error}</p>}
 </fieldset>;
}
