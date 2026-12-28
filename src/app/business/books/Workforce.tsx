import {useState} from "react";
import {statement} from "@/lib/books/incentive";
import {csv} from "@/lib/books/report";
import {adjusted} from "@/lib/books/balances";
import {today,cashier,reviewer,type Desk} from "@/lib/books/model";
import {minor,money,currencies} from "@/lib/books/math";
import {cycleSummary,type Cycle,type Worker} from "@/lib/books/workflows";
import {Field,Select,type Run} from "./Compose";
import {formValues,PayeeReview,Files,Facts} from "./Operations";

type Props={data:Desk;run:Run;open:(id:string)=>void};
export function Workforce({data,run,open}:Props){
 const [selected,pick]=useState("");
 const ops=data.operations,cash=cashier(data.role)&&data.plan==="standard";
 if(!ops||!reviewer(data.role))return null;
 const person=ops.workers.find(x=>x.id===selected)??ops.workers[0];
 return <>
  {cash&&<section className="panel ops worker-ops">
   <p className="eyebrow">People · Finance access</p><h2>Employment and pay</h2>
   <div className="bar"><a href="/business/employees">Employee directory</a><a href="/business/settings">Invitations and access</a></div>
   <p className="muted">Add employees in the directory. Invitations and login roles are managed separately.</p>
   {!person?<p>No employees yet.</p>:<>
     <label>Employee<select value={person.id} onChange={e=>pick(e.target.value)}>{ops.workers.map(x=><option key={x.id} value={x.id}>{x.full_name} · {x.department||"No department"} · {x.id.slice(0,8)}</option>)}</select></label>
     <Profile key={person.id+person.version} person={person} data={data} run={run} open={open}/>
   </>}
  </section>}
  {data.lab&&<section className="panel ops payroll-ops">
    <p className="eyebrow">Isolated test funds</p><h2>Payroll cycles</h2>
    <p className="muted">Simulated results do not change wallets, bank accounts or recorded external payments.</p>
    {cash&&<NewCycle data={data} run={run}/>}
    {!ops.cycles.length&&<p>No test payroll created yet.</p>}
    {ops.cycles.map(c=><PayRun data={data} key={c.id} run={run} cycle={c} open={open}/>)}
  </section>}
 </>;
}

function Profile({data,person:e,run,open}:Props&{person:Worker}){
 const ops=data.operations!,p=e.profile,owner=data.role==="owner";
 const terms=ops.compensation.filter(c=>c.employee===e.id);
 const current=terms.find(x=>x.effective<=today());
 const state=e.state==="active"&&e.status!=="active"?"inactive":e.state;
 const active=state==="active";
 const rows=data.documents.filter(d=>d.kind==="invoice"&&d.state==="issued"&&d.body.salespersonId===e.id&&d.body.commission>0);
 return <>
   <div className="row entry"><h3>{e.full_name}</h3><span className="pill">{state}</span></div>
   {p&&<><p>{p.title} · {p.employment} · {p.branch}</p><small>{p.email} · Started {p.started}</small></>}
   {current&&<Facts rows={[["Salary per cycle",money(current.salary,current.currency)],["Allowances",money(current.allowances,current.currency)],["Commission terms",current.rate/100+"%"]]}/>}
   {owner&&active&&<details className="entry" open={!p}><summary>{p?"Update profile":"Set up employment"}</summary>
    <form onSubmit={ev=>void run({...formValues(ev),action:"employment",id:e.id,version:e.version})}>
     <div className="fields">
      <Field label="Work email" name="email" type="email" max={254} required value={p?.email}/>
      <Field label="Job title" name="title" value={p?.title} required/><Field label="Branch" name="branch" value={p?.branch}/>
      <Select name="employment" label="Employment type" values={["Permanent","Part time","Contract","Intern"]} value={p?.employment}/>
      <Field label="Employment date" type="date" name="started" required value={p?.started||today()}/>
      <Field label="Emergency contact (optional)" name="emergency" value={p?.emergency}/>
      <Field label="Private notes" name="notes" max={500} value={p?.notes}/>
     </div><button className="primary">Save profile</button>
    </form></details>}
   {active&&p&&<>
    <details className="entry"><summary>Record new compensation</summary>
     <form onSubmit={ev=>{const f=formValues(ev);void run({...f,action:"compensation",id:e.id,base:minor(f.base),allowances:minor(f.allowances),rate:minor(f.rate)});}}>
      <div className="fields"><Field label="Effective from" name="effective" type="date" value={today()} required/>
      <Select label="Currency" name="currency" values={currencies}/><Field label="Salary per cycle" type="money" name="base" required/>
      <Field label="Allowances" type="money" name="allowances"/><Field label="Agreed commission (%)" type="money" name="rate"/></div>
      <p>Sales retain the commission rate agreed on each document. This entry preserves the employment terms.</p>
      <button>Save pay change</button>
     </form></details>
    <PayeeReview data={data} run={run} kind="employee" id={e.id}/>
   </>}
   <Files data={data} run={run} id={e.id} kind="employee" locked={!active}/>
   <details className="entry"><summary>Salary and employment history</summary>
     {terms.map(x=><p key={x.id}>{x.effective} · {money(x.salary,x.currency)} + {money(x.allowances,x.currency)} allowances · {x.rate/100}%</p>)}
     {ops.history.filter(x=>x.employee===e.id).map(x=><p key={x.version}>{x.created_at.slice(0,10)} · Revision {x.version} · {x.state}</p>)}
   </details>
   <details className="entry"><summary>Commission statement · {rows.length} invoices</summary>
     <p className="muted">Collection basis after discounts and credits. Delivery and tax are excluded. These amounts are estimates until reviewed.</p>
     {rows.map(d=>{const c=adjusted(d).incentive;return <div className="row entry" key={d.id}><button onClick={()=>open(d.id)}>{d.number}</button><span>{money(c.earned,d.currency)} earned · {money(c.remaining,d.currency)} remaining</span></div>;})}
   </details>
   {owner&&p&&state!=="offboarded"&&<div className="bar">
    {(active?["suspended","offboarded"]:["active","offboarded"]).map(target=><button key={target} onClick={()=>{
      if(confirm("Change employment to "+target+"? Review app access separately in Settings."))void run({action:"employmentState",id:e.id,state:target,version:e.version});
    }}>{target==="active"?"Reinstate":target==="suspended"?"Suspend":"Offboard"}</button>)}
   </div>}
 </>;
}
function NewCycle({data,run}:Omit<Props,"open">){
 const monthEnd=new Date(Date.parse(today().slice(0,8)+"01") + 32*86400000);
 monthEnd.setUTCDate(0);
 const [end,chooseEnd]=useState(monthEnd.toISOString().slice(0,10)),[currency,select]=useState("NGN");
 const ops=data.operations!;
 const claims=(id:string)=>data.documents.filter(d=>d.kind==="expense"&&d.state==="issued"&&d.body.claim&&d.body.employee===id&&
   d.currency===currency&&d.paid<d.total&&!d.disputed&&!ops.plans.some(p=>p.document===d.id&&["review","approved","pending","confirmed"].includes(p.state))&&
   !data.documents.some(s=>(s.body.claimId===d.id||s.body.claimAmounts?.[d.id])&&s.state!=="rejected"));
 const available=ops.workers.filter(e=>e.state==="active"&&e.status==="active"&&e.profile&&ops.payees.some(p=>p.subject===e.id&&p.state==="approved"))
   .map(e=>({e,c:ops.compensation.find(c=>c.employee===e.id&&c.effective<=end)})).filter(x=>x.c?.currency===currency);
 return <details className="entry"><summary>Calculate a payroll cycle</summary>
  <form onSubmit={ev=>{
   const f=formValues(ev);
   const rows=available.filter(({e})=>f["use"+e.id]).map(({e,c})=>{
     const get=(k:string)=>minor(f[k+e.id]||"");
     const selected=claims(e.id).filter(x=>f["claim"+x.id]).map(x=>({id:x.id,amount:x.total-x.paid}));
     return {awards:(ops.people?.awards||[]).filter(a=>f["award"+a.id+e.id]).map(a=>a.id),employee:e.id,compensation:c!.id,claims:selected,reimbursement:selected.reduce((n,x)=>n+x.amount,0),incentive:get("incentive"),bonus:get("bonus"),overtime:get("overtime"),deductions:get("deductions"),
       statutory:get("statutory"),employer:get("employer"),method:f["method"+e.id]};
   });
   void run({action:"payCycle",currency,starts:f.starts,ends:end,due:f.due,available:minor(f.available),frequency:f.frequency,rows});
  }}>
   <div className="fields">
    <Select label="Frequency" name="frequency" values={["Monthly","Weekly","Biweekly","Custom"]}/>
    <label>Currency<select value={currency} onChange={e=>select(e.target.value)}>{currencies.map(x=><option key={x}>{x}</option>)}</select></label>
    <Field label="Period start" name="starts" type="date" value={today().slice(0,8)+"01"} required/>
    <label>Period end<input type="date" value={end} required onChange={e=>chooseEnd(e.target.value)}/></label>
    <Field label="Payment date" name="due" type="date" required value={monthEnd.toISOString().slice(0,10)}/>
    <Field name="available" label="Available test funds" type="money" required/>
   </div>
   <p>Amounts are per cycle. Review statutory and employer amounts manually. No preset rates apply.</p>
   {!available.length&&<p className="muted">Add active employees with pay terms for this period and an approved test beneficiary.</p>}
   {available.map(({e,c})=><fieldset key={e.id} className="entry">
    <label><input type="checkbox" name={"use"+e.id}/> {e.full_name} · {money(c!.salary+c!.allowances,currency)} including allowances</label>
    <div className="fields"><Select name={"method"+e.id} label="Test method" values={["transfer","wallet","card"]}/>
    {claims(e.id).map(x=><label key={x.id}><input name={"claim"+x.id} type="checkbox"/> Reimburse {x.number} · {money(x.total-x.paid,currency)}</label>)}
    {ops.people?.awards.filter(a=>a.approved&&a.rule.team.some(x=>x.employee===e.id)).map(a=>{
      const s=statement(data,a,e.id);
      return s.invoice.currency===currency&&s.due>0&&s.earnedTotal===a.approved?<label key={a.id}>
       <input type="checkbox" name={"award"+a.id+e.id}/> {s.invoice.number} · {money(s.due,currency)} commission from {a.rule.due}</label>:null;
    })}
    {Object.entries({incentive:"Other incentive",bonus:"Bonus",overtime:"Overtime",deductions:"Approved deductions",statutory:"Reviewed statutory amount",employer:"Employer contribution"}).map(([k,label])=>
       <Field type="money" key={k} name={k+e.id} label={label}/> )}</div>
   </fieldset>)}
   <button disabled={!available.length} className="primary">Calculate and save draft</button>
  </form></details>;
}
function PayRun({data,cycle:c,run,open}:Props&{cycle:Cycle}){
 const s=cycleSummary(data,c),fmt=(n:number)=>money(n,c.currency),can=cashier(data.role)&&data.plan==="standard";
 const step=(next:string,label:string)=><button onClick={()=>{
   const reason=next==="cancelled"?prompt("Reason for cancelling or rejecting this payroll"):undefined;
   if(next==="cancelled"?!reason?.trim():!confirm(label+" · "+fmt(s.total)+"?"))return;
   void run({action:"cycleStep",id:c.id,expectedState:c.state,next,reason});
 }}>{label}</button>;
 const attempt=(id:string,expected:string,scenario:string)=>({id,expected,scenario,attempts:data.operations!.attempts.filter(a=>a.document===id).length});
 const execute=(rows:ReturnType<typeof attempt>[])=>{if(confirm("Run "+rows.length+" test payment(s)? No money will move."))void run({action:"cyclePay",id:c.id,expectedState:c.state,rows});};
 const download=()=>{
   const rows=s.entries.map(({d,p})=>[d.number,d.body.contact,c.period,c.due,c.currency,...[d.body.gross,d.body.deductions,d.body.statutory,
      d.body.reimbursement,d.total,d.body.employer].map(n=>((n??0)/100).toFixed(2)),p?.method||"",p?.state||"",p?.id||""]);
   const file=new Blob([csv([["Test payslip","Employee","Period","Due","Currency","Gross","Deductions","Statutory","Reimbursement","Net","Employer","Test method","Test outcome","Test reference"],...rows])],{type:"text/csv;charset=utf-8"});
   const a=document.createElement("a");a.href=URL.createObjectURL(file);a.download="test-payroll-"+c.id+".csv";a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 const initial=s.entries.filter(x=>x.p?.state==="approved");
 const day=can&&c.state==="approved"&&c.due<=today();
 return <section className="entry cycle-summary"><div className="row"><h3>{c.period}</h3><span className="pill">{s.status==="review"?"Awaiting approval":s.status==="draft"?"Calculated draft":s.status}</span></div>
   <p className="muted">{c.frequency} · Pay date {c.due} · {s.entries.length} employees · Test funds {fmt(c.available)}</p>
   <Facts rows={[["Net pay",fmt(s.total)],["Test confirmed",fmt(s.settled)],["Awaiting transfer",s.pending.length],["Failed",s.failed.length]]}/>
   {can&&<button onClick={download}>Download test payroll report</button>}
   {c.reason&&<p>{c.reason}</p>}
   {data.plan==="standard"&&<div className="bar">
    {c.state==="draft"&&c.actor===data.actor&&can&&step("review","Submit for approval")}
    {["review","approved"].includes(c.state)&&c.actor!==data.actor&&!data.operations!.people?.reviews.some(r=>r.subject===c.id&&r.actor===data.actor&&r.version===(data.operations!.people?.controls.find(x=>x.currency===c.currency)?.version||0))&&step("approved","Approve test payroll")}
    {(["draft","review"].includes(c.state)||c.state==="approved"&&initial.length===s.entries.length)&&(can||c.actor!==data.actor)&&step("cancelled","Cancel cycle")}
    {day&&!!initial.length&&<button className="primary" onClick={()=>execute(initial.map(({d,p})=>attempt(d.id,"approved",p!.method==="transfer"?"pending":"approve")))}>Run outstanding tests</button>}
   </div>}
   {s.entries.map(({d,p})=><div className="entry" key={d.id}>
    <div className="row"><strong>{d.body.contact}</strong><b>{fmt(d.total)}</b></div>
    <p>{p?.method==="transfer"?"Bank transfer":p?.method==="card"?"Card":p?.method==="wallet"?"Wallet":"Method unavailable"} · {p?.state==="review"?"awaiting approval":p?.state} · {d.number}</p>
    <div className="bar"><button onClick={()=>open(d.id)}>View payslip</button>
     {day&&p&&["approved","failed"].includes(p.state)&&<>
      <button onClick={()=>execute([attempt(d.id,p.state,p.method==="transfer"?"pending":"approve")])}>{p.state==="failed"?"Retry failed row":"Run test"}</button>
      {p.method==="card"&&<button onClick={()=>execute([attempt(d.id,p.state,"decline")])}>Simulate decline</button>}
     </>}
     {day&&p?.state==="pending"&&<>
      <button onClick={()=>execute([attempt(d.id,p.state,"receive")])}>Confirm transfer</button>
      <button onClick={()=>execute([attempt(d.id,p.state,"reject")])}>Report failure</button>
     </>}
    </div>
   </div>)}
 </section>;
}
