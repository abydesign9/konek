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
   {days.length>0&&<p>{!active?"Paused":d.subscribed?"Customer opted in":"Awaiting customer consent via the private link"}</p>}
   {cash&&active&&d.body.email&&<details><summary>Configure reminders</summary>
    <form onSubmit={e=>{
      e.preventDefault();
      void run({action:"reminders",id:d.id,days:new FormData(e.currentTarget).getAll("day").map(Number)});
    }}>
      <p>Adding dates requires fresh consent. Schedule uses UTC. After an interruption, only the latest eligible reminder can be sent, up to three days late.</p>
      <div className="fields">{reminderDays.map(n=><label key={n}><input type="checkbox" name="day" value={n} defaultChecked={days.includes(n)}/>{when(n)}</label>)}</div>
      <button>Save reminders</button>
    </form>
   </details>}
   {!d.body.email&&<p>This invoice has no customer email for consent matching.</p>}
   {cash&&days.length>0&&<button onClick={()=>void run({action:"reminders",id:d.id,days:[]})}>Disable reminders</button>}
   {events.map(e=><p className="entry" key={e.day_offset+e.outcome}>{new Date(e.created_at).toLocaleString()} · {when(e.day_offset)} · {e.outcome}{!!e.late_days&&" · "+e.late_days+" day"+(e.late_days===1?"":"s")+" late"}</p>)}
 </section>;
}
