import {recordScopes} from "@/lib/books/model";
import {currencies,money} from "@/lib/books/math";
import type {Catalogue} from "@/lib/books/trialTerms";
import {useState} from "react";

export function BookAccess({id}:{id:string}){
 const [summary,show]=useState<Record<string,number>>();
 const [plan,set]=useState(""),[error,warn]=useState(""),[busy,lock]=useState(false);
 const [catalogue,update]=useState<Catalogue>();
 const pending=catalogue?.offers.find(x=>x.approved===null);
 async function request(reason?:string,offer?:object){
  lock(true);warn("");
  try{
   const response=await fetch("/api/admin/business/"+id+"/books",reason?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason,offer,plan:offer?"offer":plan==="standard"?"read_only":"standard"})}:{cache:"no-store"});
   const data=await response.json();
   if(response.ok){set(data.plan);if(data.catalogue||data.summary)update(data.catalogue);if(data.summary)show(data.summary);}else{set("");warn(data.error);}
  }catch{set("");warn("Check the access status again.");}finally{lock(false);}
 }
 return <div className="rv-book-access mt-2 text-xs">
 <button disabled={busy} onClick={()=>void request()} className="underline">Check business books access</button>
 {plan&&summary&&<section className="rv-surface my-3" aria-label="Business operations">
 <div className="rv-head"><h3>Business operations</h3><span>{plan==="standard"?"Entries enabled":"Read only"}</span></div>
 <div className="rv-metrics">{Object.entries({members:"Active team members",units:"Business units",invoices:"Issued invoices",disputes:"Disputed records"}).map(([k,v])=>
 <div key={k}>{v}<strong>{summary[k]}</strong></div>)}</div>
 <h3>Reconciliation</h3>
 {Object.entries({pending:"Pending test plans",failed:"Failed test plans",test_rows:"Unresolved bulk test rows",investigations:"Open investigations"}).map(([k,v])=>
 <div className="flex justify-between border-b py-3" key={k}><span>{v}</span><strong>{summary[k]}</strong></div>)}
 <p className="mt-3">Counts for this business only. This view cannot change balances or settle payments.</p>
 </section>}
 {plan&&catalogue&&<section className="rv-surface my-4" aria-label="Invoice API plans">
  <div className="rv-head"><h3>Invoice API plans</h3><span>Sandbox</span></div>
  <p className="mb-3">Plan changes require a second reviewer. Businesses choose whether to enrol. No funds move.</p>
  {catalogue.offers.map(({revision,terms:t,approved})=><article className="rounded-xl border p-3 mb-2" key={revision}>
    <strong>{t.name} · v{revision} · {approved?"Approved":"Awaiting review"}</strong>
    <p>{money(t.monthly,t.currency??"NGN")} monthly · {money(t.annual,t.currency??"NGN")} annually</p>
    <p>Additional API reads · {t.records?.join(", ")||"None"}</p>
    <p>Invoice API reports · {t.invoiceReports?"Included":"Off"}</p>
    <p>Document approval · {t.independentOnly?"Independent only":"Workspace policy"}</p>
    {Object.entries(t.limits??{}).map(([key,n])=><p key={key}>{key} · {n}</p>)}
    <p>{t.requests.toLocaleString()} requests per period · {t.trialDays} trial days · {t.graceDays} grace days</p>
  </article>)}
  <form key={catalogue.revision+String(!!pending)} onSubmit={e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const action=pending?(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value"):"propose";
    if(!action)return;
    const terms=pending?undefined:{name:data.get("name"),currency:data.get("currency"),records:data.getAll("records"),invoiceReports:data.has("invoiceReports"),independentOnly:data.has("independentOnly"),monthly:Number(data.get("monthly"))*100,annual:Number(data.get("annual"))*100,
      limits:Object.fromEntries(["customers","products","branches","users","employees","invoices"].filter(k=>data.get(k)).map(k=>[k,Number(data.get(k))])),
      trialDays:Number(data.get("trial")),graceDays:Number(data.get("grace")),requests:Number(data.get("requests"))};
    void request(String(data.get("reason")),{action,revision:catalogue.revision,terms});
   }}>
   {!pending&&<fieldset className="grid gap-3 sm:grid-cols-2">
    <legend className="font-semibold mb-2">Propose terms</legend>
    <label>Plan<select name="name" className="block rounded-lg border w-full p-2">{["Free","Starter","Growth","Business","Enterprise"].map(name=><option key={name}>{name}</option>)}</select></label>
    <label>Billing currency<select name="currency" required className="block rounded-lg border w-full p-2">{currencies.map(code=><option key={code}>{code}</option>)}</select></label>
    {([["monthly","Monthly price (whole units)",0,90000000000],["annual","Annual price (whole units)",0,90000000000],["trial","Trial days",1,90],["grace","Grace days",0,30],["requests","Requests per period",1,1000000]] as const).map(([key,label,min,max])=>
     <label key={key}>{label}<input name={key} type="number" required min={min} max={max} className="block min-w-0 w-full rounded-lg border p-2"/></label>)}
    <fieldset className="sm:col-span-2">
     <legend>Optional read access for the sandbox key</legend>
     <div className="grid gap-2 sm:grid-cols-2">{recordScopes.map(field=><label key={field} className="capitalize">
      <input type="checkbox" name="records" value={field}/> {field}</label>)}</div>
    </fieldset>
    <label><input type="checkbox" name="invoiceReports"/> Include invoice API reports</label>
    <label><input type="checkbox" name="independentOnly"/> Require independent document review</label>
    <p className="sm:col-span-2">Payroll always requires independent review. Document review stays independent after cancellation until the owner changes the policy.</p>
    <p className="sm:col-span-2">Optional limits. Blank means unlimited. Users include the owner. Invoice counts reset with each period.</p>
    {["customers","products","branches","users","employees","invoices"].map(key=><label key={key} className="capitalize">{key}
      <input type="number" min={1} max={1000000} name={key} className="block w-full rounded-lg border p-2"/></label>)}
   </fieldset>}
   <label className="block my-3">Reason<input className="block w-full rounded-lg border p-2" name="reason" required minLength={8} maxLength={180}/></label>
   <button disabled={busy} className="rounded-xl bg-indigo p-3 text-white" value="approve">{pending?"Approve terms":"Send for review"}</button>
   {pending&&<button disabled={busy} className="ml-3 underline" value="reject">Reject</button>}
  </form>
 </section>}
 {plan&&<form key={plan} onSubmit={e=>{e.preventDefault();void request(String(new FormData(e.currentTarget).get("reason")));}}>
 <p>{plan==="standard"?"Entries enabled":"Read only"} · Restoring access requires a second administrator.</p>
 <input required minLength={8} maxLength={180} name="reason" aria-label="Access change reason" placeholder="Reason for change" className="border p-2"/>
 <button className="rounded-xl bg-indigo p-2 text-white" disabled={busy}>{plan==="standard"?"Pause entries":"Restore entries"}</button>
 </form>}
 {error&&<p role="alert">{error}</p>}</div>;
}
