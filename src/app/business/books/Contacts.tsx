"use client";
import {useRef,useState} from "react";
import {customerColumns,customerRows,customerSummary} from "@/lib/books/contacts";
import {money} from "@/lib/books/math";
import type {Contact,Desk} from "@/lib/books/model";
import type {Run} from "./Compose";

export function ContactFiles({contacts,edit,run,download}:{contacts:Contact[];edit:boolean;run:Run;download:(rows:string[][])=>void}){
  const [preview,set]=useState<Record<string,string>[]>([]);
  const [error,warn]=useState("");
  const field=useRef<HTMLInputElement>(null);
  const [reading,lock]=useState(false);
  const customers=contacts.filter(c=>c.kind==="customer");
  async function read(file:File){
    lock(true);set([]);warn("");
    try{
      if(!/\.csv$/i.test(file.name)||file.size>524288)throw Error("Choose a CSV up to 512 KB.");
      const {parse}=await import("papaparse");
      const parsed=parse(await file.text(),{skipEmptyLines:"greedy",delimiter:","});
      if(parsed.errors.length)throw Error("Check the CSV formatting.");
      const rows=customerRows(parsed.data);
      if(JSON.stringify({action:"importCustomers",rows}).length>786432)throw Error("Split the file into smaller imports.");
      set(rows);
    }catch(e){warn(e instanceof Error?e.message:"Check the file and try again.");}
    finally{lock(false);if(field.current)field.current.value="";}
  }
  return <>
    <div className="bar">
      {!!customers.length&&<button onClick={()=>download([[...customerColumns,"status"],...customers.map(c=>
        [...customerColumns.map(k=>k==="name"?c.name:c.details[k]||""),c.archived?"Archived":"Active"])])}>Export matching customers ({customers.length})</button>}
      {edit&&<><button onClick={()=>download([customerColumns])}>Customer CSV template</button>
        <label>Import customers · up to 250 rows<input type="file" ref={field} disabled={reading} accept=".csv" onChange={e=>{const file=e.target.files?.[0];if(file)void read(file);}}/></label></>}
    </div>
    {reading&&<p role="status">Checking file…</p>}
    {error&&<p role="alert" className="alert">{error}</p>}
    {preview.length>0&&<section className="panel">
      <h3>Review {preview.length} new customers</h3>
      <p>All rows must pass. A duplicate active name cancels the whole import.</p>
      <ol>{preview.map(row=><li className="entry" key={row.name}>{row.name} · {row.email||row.phone||"No contact details"}</li>)}</ol>
      <div className="bar"><button onClick={()=>set([])}>Cancel</button>
        <button className="primary" onClick={()=>void run({action:"importCustomers",rows:preview})}>Confirm import</button></div>
    </section>}
  </>;
}

export function CustomerActivity({data,id,currency,open}:{data:Desk;id:string;currency:string;open:(id:string)=>void}){
  const a=customerSummary(data.documents,data.payments,id,currency,data.contacts.filter(c=>c.merged_into===id).map(c=>c.id));
  const amounts={"Invoiced":a.invoiced,"Received":a.received,"Credits":a.credits,"Outstanding":a.outstanding,"Overdue":a.overdue,"Delivered sales before tax":a.sales};
  return <>
    <div className="tiles">{Object.entries(amounts).map(([label,value])=><div className="tile" key={label}>{label}<strong>{money(value,currency)}</strong></div>)}</div>
    <p>Average time to full payment · {a.days===null?"No settled invoices":a.days+" days"}</p>
    <p>Last confirmed payment · {a.lastPayment?.slice(0,10)??"None"}</p>
    <p>Projects · {a.projects.join(", ")||"None linked"}</p>
    <h3>Payment history · {currency}</h3>
    {!a.history.length&&<p>No payments recorded in this currency.</p>}
    {a.history.map(p=><div key={p.id} className="row entry"><button onClick={()=>open(p.id)}>Receipt R-{p.receipt_no}</button>
      <span>{p.created_at.slice(0,10)} · {p.method}</span><strong>{money(p.amount,currency)} {p.reversed_at&&"· Reversed"}</strong></div>)}
  </>;
}
