import {useState} from "react";
import {minor,money} from "@/lib/books/math";
import {status,today,type Doc} from "@/lib/books/model";
import {maximumMilestones,validatePlan} from "@/lib/books/stages";
import {outstanding} from "@/lib/books/balances";
import type {Run} from "./Compose";

type Entry={label:string;due:string;amount:string};
const blank:Entry={label:"",due:"",amount:""};

export function Milestones({quote,run}:{quote:Doc;run:Run}){
  const {total,body:{deposit},currency}=quote;
  const fmt=(n:number)=>money(n,currency);
  const [rows,set]=useState<Entry[]>(()=>[
    {label:deposit?"Deposit":"",amount:deposit?(deposit/100).toFixed(2):"",due:today()},
    {...blank,label:"Final balance"}
  ]);
  const [error,warn]=useState("");
  const [review,preview]=useState(false);
  const last=rows.length-1;
  const parts=rows.slice(0,last).map(r=>minor(r.amount));
  const valid=parts.every(n=>n>=0);
  const remaining=total-parts.reduce((sum,n)=>sum+n,0);
  const plan=rows.map(({label,due},i)=>({label:label.trim(),due,amount:i===last?remaining:parts[i]}));
  function change(next:Entry[]){
    set(next);warn("");preview(false);
  }
  function update(i:number,patch:Partial<Entry>){
    change(rows.map((r,j)=>i===j?{...r,...patch}:r));
  }
  return <section className="panel milestone-editor no-print" aria-label="Plan milestone invoices">
    <form onSubmit={e=>{
      e.preventDefault();
      try{validatePlan(plan,total,deposit,today());}
      catch(err){warn(err instanceof Error?err.message:"Check the plan.");return;}
      if(!review){preview(true);return;}
      void run({action:"issueMilestones",id:quote.id,plan});
    }}>
      <div className="row"><div><p className="eyebrow">{quote.number} · {rows.length} invoices</p>
        <h2>{quote.body.contact}</h2></div><strong className="plan-total">{fmt(total)}</strong></div>
      <p>{review?"All invoices will be issued now. Each has a separate due date and receipt history. No money will move.":
        "Choose a name and a later due date for each stage. The final invoice covers the remainder. Customers can see the names."}</p>
      {review?<><div className="plan-meter" aria-hidden="true">{plan.map((r,i)=>
        <span key={i} style={{width:(100*r.amount/total)+"%"}}/>)}</div>
        {plan.map((r,i)=><div className="row entry" key={i}>
          <div><strong>{i+1}. {r.label}</strong><p className="muted">Due {r.due}</p></div>
          <strong>{fmt(r.amount)}</strong></div>)}
        <div className="row mt-5"><button type="button" onClick={()=>preview(false)}>Edit plan</button>
          <button className="primary" type="submit">Issue {rows.length} invoices</button></div></>:
        <>{rows.map((r,i)=><fieldset className="plan-line" key={i}>
          <legend>Milestone {i+1}</legend>
          <div className="fields">
            <label>Name<input required maxLength={64} value={r.label} name={"label-"+i}
              onChange={e=>update(i,{label:e.target.value})}/></label>
            <label>Due date<input type="date" required min={today()} max="2099-12-31" name={"due-"+i}
              value={r.due} onChange={e=>update(i,{due:e.target.value})}/></label>
            {i===last||i===0&&deposit>0?<div><b>{i===last?"Final amount":"Agreed deposit"}</b>
              <output aria-live="polite">{i!==last?fmt(deposit):valid&&remaining>0?fmt(remaining):"Check amounts"}</output></div>:
              <label>Amount · {currency}<input inputMode="decimal" required value={r.amount} name={"amount-"+i}
                placeholder="0.00" onChange={e=>update(i,{amount:e.target.value})}/></label>}
          </div>
          {i>0&&i<last&&<button type="button" onClick={()=>change(rows.filter((_,j)=>j!==i))}>Remove milestone {i+1}</button>}
        </fieldset>)}
        <div className="row mt-4">
          <button type="button" disabled={rows.length>=maximumMilestones} onClick={()=>change([...rows.slice(0,last),blank,rows[last]])}>Add milestone</button>
          <button className="primary" type="submit">Review invoices</button>
        </div></>}
      {error&&<p role="alert" className="alert">{error}</p>}
    </form>
  </section>;
}

export function MilestoneHistory({invoices,open}:{invoices:Doc[];open:(id:string)=>void}){
  const sorted=[...invoices].sort((a,b)=>a.due.localeCompare(b.due));
  const fmt=(amount:number)=>money(amount,sorted[0].currency);
  return <section className="panel no-print">
    <div className="row"><h3>Milestone invoices</h3>
      <strong>Outstanding {fmt(sorted.reduce((n,d)=>n+(d.state==="issued"?outstanding(d):0),0))}</strong>
    </div>
    {sorted.map(d=><div className="entry row" key={d.id}>
      <div><b>{d.body.milestone?.label}</b><p className="muted">{d.number} · Due {d.due} · {status(d)}</p></div>
      <div className="bar"><strong>{fmt(d.total)}</strong><button onClick={()=>open(d.id)}>View {d.number}</button></div>
    </div>)}
  </section>;
}
