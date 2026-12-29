import {useState} from "react";
import {money} from "@/lib/books/math";
import {peopleTypes,initial,descriptions,fees,price,types,type Config,type Service,type Field} from "@/lib/registration/model";
import {today} from "@/lib/books/model";

export type Run=(body:Record<string,unknown>)=>Promise<void>;
const label=(s:string)=>s.replace(/[A-Z]/g,c=>" "+c.toLowerCase()).replace(/^./,c=>c.toUpperCase());
export function Builder({service,run}:{service?:Service;run:Run}){
 const [c,set]=useState<Config>(service?.config??initial("","BN"));
 const [enabled,enable]=useState(service?.enabled??false);
 const edit=(i:number,v:Partial<Field>)=>set({...c,fields:c.fields.map((f,j)=>j===i?{...f,...v}:f)});
 function move(i:number,delta:number){
   const list=c.fields.slice();list.splice(i+delta,0,...list.splice(i,1));set({...c,fields:list});
 }
 let quote;
 try{quote=price(c.costs);}catch{/* Invalid configuration is blocked on save. */}
 return <form className="panel" onSubmit={e=>{
   e.preventDefault();const f=new FormData(e.currentTarget);
   if(confirm("Publish a new version? Existing submissions keep their original terms."))void run({action:"publish",version:service?.version??0,config:c,
     code:service?.code??f.get("code"),enabled,effective:f.get("effective"),authorised:f.has("authorised")});
 }}>
   <h2>{service?service.config.name+" · Version "+service.version:"New registration service"}</h2>
   <section className="entry"><h3>Pricing and intake</h3>
     <p>Enter fees in naira. The service percentage applies to statutory and passed-through charges.</p>
     <div className="fields">{fees.map(k=><label key={k}>{k==="rateBps"?"Service rate (%)":(k==="fixed"?"Fixed service fee":label(k))+" (₦)"}<input type="number" min="0" step="0.01" max={k==="rateBps"?100:undefined} defaultValue={c.costs[k]/100} required onChange={e=>set({...c,costs:{...c.costs,[k]:Math.round(Number(e.target.value)*100)}})}/></label>)}</div>
     <label><input type="checkbox" checked={c.costs.passCosts} onChange={e=>set({...c,costs:{...c.costs,passCosts:e.target.checked}})}/>Pass fulfilment and payment costs through to customer</label>
     {quote&&<p>Service revenue {money(quote.service,"NGN")} · Contribution {money(quote.contribution,"NGN")}</p>}
   </section>
   <h3>{quote?"Customer total · "+money(quote.total,"NGN"):"Check price inputs"}</h3>
   <label><input type="checkbox" checked={enabled} onChange={e=>{
     enable(e.target.checked);
     if(e.target.checked){
       const i=c.fields.findIndex(f=>f.type==="declaration"&&!f.disabled&&!f.archived&&!f.when);
       if(i>=0)edit(i,{required:true});
     }
   }}/>Accept new applications and require a declaration</label>
   {enabled&&<label><input name="authorised" type="checkbox" required/>I confirm authorisation and readiness to provide this service.</label>}
   <div className="fields">
     {!service&&<label>Service code<input name="code" required pattern="[A-Z][A-Z0-9_\-]{1,23}"/></label>}
     {descriptions.map(k=><label key={k}>{k==="partner"?"Accredited partner (internal)":label(k)}
       <input required={enabled&&k!=="partner"} value={c[k]} onChange={e=>set({...c,[k]:e.target.value})}/></label>)}
     <label>Effective date<input type="date" name="effective" defaultValue={today()} required/></label>
   </div>
   <details><summary>Application fields and document requirements</summary>
     {c.fields.map((f,i)=><details className="entry" key={i}>
       <summary>{i+1}. {f.section} · {f.label}{f.archived?" · Archived":f.disabled?" · Disabled":f.required?" · Required":""}</summary>
       <div className="fields">
         {(["key","label","section","when","equals"] as const).map(k=><label key={k}>{k==="when"?"Show when earlier field key":label(k)}<input value={f[k]??""} onChange={e=>edit(i,{[k]:e.target.value})}/></label>)}
         <label>Input type<select value={f.type} onChange={e=>edit(i,{type:e.target.value,personDetails:undefined})}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
         {peopleTypes.includes(f.type)&&<label><input type="checkbox" checked={!!f.personDetails}
           onChange={e=>edit(i,{personDetails:e.target.checked,limit:undefined})}/>Collect separate contact details for each person</label>}
         {!f.personDetails&&<label>Character limit<input type="number" min="1" max="2000" value={f.limit??""} onChange={e=>edit(i,{limit:Number(e.target.value)||undefined})}/></label>}
         {["select","radio"].includes(f.type)&&<label>Options, one per line<textarea value={f.choices?.join("\n")??""} onChange={e=>edit(i,{choices:e.target.value.split("\n")})}/></label>}
       </div>
       <div className="bar">{(["required","disabled","archived"] as const).map(k=><label key={k}><input type="checkbox" checked={!!f[k]} onChange={e=>edit(i,{[k]:e.target.checked})}/>{label(k)}</label>)}
       <button type="button" disabled={!i} onClick={()=>move(i,-1)}>Move up</button>
       <button type="button" disabled={i===c.fields.length-1} onClick={()=>move(i,1)}>Move down</button></div>
     </details>)}
     <button type="button" onClick={()=>set({...c,fields:[...c.fields,{section:"New section",key:"field"+c.fields.length,label:"New field",type:"text"}]})}>Add field</button>
   </details>

   <details><summary>Support settings and workflow controls</summary>
     {(["categories","templates","disabledStages"] as const).map(k=><label key={k}>{label(k)} · one per line<textarea value={c[k].join("\n")} onChange={e=>set({...c,[k]:e.target.value?e.target.value.split("\n"):[]})}/></label>)}
     <label>Escalate after hours (0 turns off)<input type="number" min="0" value={c.responseHours} onChange={e=>set({...c,responseHours:Number(e.target.value)})}/></label>
   </details>
   <button className="primary" disabled={!quote}>Publish new version</button>
 </form>;
}
