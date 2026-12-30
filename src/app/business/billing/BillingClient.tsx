"use client";
import {useState} from "react";
import {BusinessShell} from "@/components/BusinessShell";
import {ControlTitle,useRecords} from "../WorkspaceControls";
import type {FeeEntry} from "@/lib/business/feeStatementService";

function amount(value:bigint,currency:string){
 const magnitude=value<0n?-value:value;
 return currency+" "+(value<0n?"−":"")+(magnitude/100n).toLocaleString("en-NG")+"."+String(magnitude%100n).padStart(2,"0");
}
export function BillingClient(){
 const {name,records,status}=useRecords<FeeEntry>("/api/business/fee-statement");
 const [filter,setFilter]=useState("");
 const entries=records?.filter(r=>[r.description,r.id,r.status,r.currency,r.kind.replaceAll("_"," ")].join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
 const totals=new Map<string,bigint>();
 for(const r of records??[])if(r.status==="completed")totals.set(r.currency,(totals.get(r.currency)??0n)+BigInt(r.amount_minor));
 return <BusinessShell businessName={name}>
  <ControlTitle title="Billing & fees" description="View charges by type and reference. There’s no subscription fee."/>
  <section className="rv-surface rv-controls mx-auto max-w-2xl">
   <h2>Breakdown</h2><p>Completed charges among the latest 200 fee records, grouped by currency. Transfers are excluded.</p>
   {status}
   {records&&totals.size===0&&<p>No completed charges in this statement.</p>}
   {[...totals].map(([currency,value])=><div key={currency} className="rv-fee-line"><span>Card fees · {currency}</span><strong>{amount(value,currency)}</strong></div>)}
  </section>
  <a className="rv-ctl my-5" href="#history">Review history ↓</a>
  <section id="history" className="rv-surface rv-controls scroll-mt-24"><h2>Fee history</h2>
   <input type="search" aria-label="Search fee history" placeholder="Search fees, status, currency or reference" value={filter} onChange={e=>setFilter(e.target.value)}/>
   {entries?.length===0&&<p>{filter?"No matching fees.":"No charges recorded."}</p>}
   {entries?.map(e=><div className="rv-fee-line" key={e.id}><div>{e.description||"Card fee"} · {e.status}<small>{new Date(e.created_at).toLocaleString()} · {e.id}</small></div><strong>{amount(BigInt(e.amount_minor),e.currency)}</strong></div>)}
  </section>
 </BusinessShell>;
}
