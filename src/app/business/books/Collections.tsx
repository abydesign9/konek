import {scheduledDate} from "@/lib/books/invoiceReview";
import {useState} from "react";
import {useClock} from "@/lib/useClock";
import {type Desk,type Doc,reminderDays} from "@/lib/books/model";
import {outstanding} from "@/lib/books/balances";
import type {Run} from "./Compose";

const when=(n:number)=>n<0?(-n)+" days before":n?n+" days overdue":"On the due date";
export function Collections({d,data,cash,run}:{d:Doc;data:Desk;cash:boolean;run:Run}){
 const clock=useClock();
 const events=(data.reminders??[]).filter(x=>x.document===d.id);
 const active=outstanding(d)>0&&!d.disputed&&!data.contacts.find(c=>c.id===d.contact)?.archived;
 const days=d.reminder_days??[];
 const linked=d.shared&&!!d.request_expires_at&&Date.parse(d.request_expires_at)>clock;
 const receipts=outstanding(d)===0&&!d.disputed&&data.payments.some(p=>p.document===d.id&&!p.reversed_at)&&!data.contacts.find(c=>c.id===d.contact)?.archived;
 if(!d.shared&&!days.length&&!events.length&&(!cash||(!active&&!receipts)))return null;
 return <section className="panel no-print">
   <h3>{receipts?"Share confirmed receipts":"Request payment"}</h3>
   {d.shared&&d.request_expires_at&&<p>Private link · {Date.parse(d.request_expires_at)<=clock?"Expired":"Expires"} {new Date(d.request_expires_at).toLocaleString()}</p>}
   <p>Customers can review this invoice and print confirmed receipts. Authorised testers can try checkout without moving money. Live payments are off.</p>
   <div className="bar">
     {cash&&(active||receipts)&&<form className="bar" onSubmit={e=>{
       e.preventDefault();
       const validDays=Number(new FormData(e.currentTarget).get("validDays"));
       if(confirm("Create a private link valid for "+validDays+" days? This cancels any previous link and reminder consent."))
         void run({action:"requestInvoice",id:d.id,validDays,receiptOnly:receipts,guest:new FormData(e.currentTarget).has("guest")});
     }}>
       <label>Valid for (days)<input type="number" min="1" max="90" defaultValue="30" name="validDays" required/></label>
       {data.lab&&active&&<label><input type="checkbox" name="guest"/>Allow guest test payments on this new link</label>}
       <button className="primary">{receipts?"Create receipt-only link":d.shared?"Replace invoice link":"Create invoice link"}</button>
     </form>}
     {cash&&d.shared&&<button onClick={()=>{if(confirm("Disable the link and stop reminders?"))void run({action:"revokeInvoice",id:d.id});}}>Revoke invoice link</button>}
   </div>
   <h3>Payment reminders</h3>
   <p>In-app test delivery only · {days.length?days.map(when).join(" · "):"Off"}</p>
   {days.length>0&&<p>{!active?"Paused":!linked?"Paused until a current invoice link is available":d.subscribed?"Customer opted in":"Awaiting customer consent via the private link"}</p>}
   {days.length>0&&<ul className="my-3">{days.map(offset=>{
     const date=scheduledDate(d.due,offset);
     const history=events.filter(e=>e.day_offset===offset);
     const status=history.some(e=>e.outcome==="delivered")?"Delivered":!active||!linked?"Paused":
       Date.parse(date+"T00:00:00Z")>=Date.parse(d.request_expires_at!)?"After link expiry":
       !d.subscribed?"Awaiting consent":date<new Date(clock).toISOString().slice(0,10)?"No delivery recorded":"Scheduled";
     return <li className="row entry" key={offset}><span>{when(offset)} · {date} UTC</span><strong>{status}</strong></li>;
   })}</ul>}
   {cash&&active&&d.body.email&&<details><summary>Configure reminders</summary>
    <ReminderReview key={d.id+":"+days.join(",")+":"+d.subscribed} d={d} run={run}/>
   </details>}
   {!d.body.email&&<p>This invoice has no customer email for consent matching.</p>}
   {cash&&days.length>0&&<button onClick={()=>void run({action:"reminders",id:d.id,days:[]})}>Disable reminders</button>}
   {events.map(e=><p className="entry" key={e.day_offset+e.outcome}>{new Date(e.created_at).toLocaleString()} · {when(e.day_offset)} · {e.outcome}{!!e.late_days&&" · "+e.late_days+" day"+(e.late_days===1?"":"s")+" late"}</p>)}
 </section>;
}

function ReminderReview({d,run}:{d:Doc;run:Run}){
 const initial=d.reminder_days??[];
 const [days,select]=useState(initial),[review,show]=useState(false);
 const added=days.some(day=>!initial.includes(day));
 return <form className="rv-confirm-panel" onSubmit={e=>{
   e.preventDefault();
   if(!review){show(true);return;}
   show(false);
   void run({action:"reminders",id:d.id,days});
 }}>
  <p>Reminders stop when the invoice is paid, disputed or the link is revoked. External delivery is off.</p>
  <label>Customer<input readOnly value={d.body.contact}/></label>
  <label>Consent<output>{!days.length?"Off":added?"Fresh consent required":d.subscribed?"Customer opted in":"Awaiting consent"}</output></label>
  <fieldset disabled={review}><legend>Schedule in UTC</legend>
   <div className="fields">{reminderDays.map(n=><label key={n}><input type="checkbox" name="day" value={n} checked={days.includes(n)}
    onChange={e=>select(e.target.checked?[...days,n].sort((a,b)=>a-b):days.filter(x=>x!==n))}/>{when(n)} · {scheduledDate(d.due,n)}</label>)}</div>
  </fieldset>
  <label>Delivery<output>In-app simulation only</output></label>
  <p>After an interruption, only the latest eligible reminder can be sent, up to three days late.</p>
  {review&&<><p role="status">{days.length?"Review "+d.number+" · "+days.map(when).join(" · "):"Turn off all reminders for "+d.number+"?"}</p>
   <button type="button" onClick={()=>show(false)}>Edit schedule</button></>}
  <button className="primary" type="submit">{review?"Confirm schedule":"Review schedule"}</button>
 </form>;
}
