"use client";
import {useState,useEffect} from "react";
import {businessFetch} from "@/lib/business/scopedFetch";
import {money,minor} from "@/lib/books/math";
import {journal,accounts,type Adjustment} from "@/lib/books/journal";
import type {Desk} from "@/lib/books/model";
import {csv} from "@/lib/books/report";
type State={adjustments:Adjustment[];eligible:number;policy?:{version:string;commission:number;minimum:number};transfers?:{kind:string;amount:number;id:string;destination:string;created_at:string}[]};
async function request(body?:object):Promise<State>{
 const r=await businessFetch("/api/business/finance",{method:body?"POST":"GET",headers:{"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
 const result=await r.json();
 if(!r.ok)throw Error(result.error||"Finance unavailable.");
 return result;
}
function useFinance(){
 const [state,set]=useState<State>(),[busy,lock]=useState(false),[error,warn]=useState("");
 useEffect(()=>{let active=true;request().then(x=>{if(active)set(x);}).catch(()=>{if(active)warn("Finance records unavailable. Refresh to retry.");});return ()=>{active=false;};},[]);
 async function save(b:object,summary:string,form?:HTMLFormElement){
  if(busy||!confirm(summary))return;
  warn("");lock(true);
  try{set(await request({...b,id:crypto.randomUUID()}));form?.reset();}
  catch(e){warn(e instanceof Error?e.message:"Check the register before retrying.");}
  finally{lock(false);}
 }
 return {state,busy,error,save};
}
const ngn=(n:number)=>money(n,"NGN");
export function TestCash({rewards=false}:{rewards?:boolean}){
 const {state,busy,error,save}=useFinance();
 if(!state?.transfers)return error&&!rewards?<p role="status">{error}</p>:null;
 const {transfers,eligible,policy}=state;
 const balance=transfers.reduce((n,t)=>n+(t.kind==="withdraw"?-t.amount:t.amount),0);
 const commission=eligible*(policy?.commission??0);
 return <section className="rv-surface my-4" id="withdrawal">
 <div className="rv-spread"><h2>{rewards?"Referral payout":"Test wallet"}</h2><strong>{ngn(balance)}</strong></div>
 <p className="my-2 text-sm">Simulation only · Separate from bank accounts and the accounting ledger.</p>
 {rewards?<><p>{eligible} qualified referrals · {policy?ngn(policy.commission)+" each · Minimum "+ngn(policy.minimum):"No commission policy published"}</p>
 <button className="rv-ctl primary" disabled={busy||!policy||commission<policy.minimum||commission>1e8} onClick={()=>save({kind:"commission",amount:commission,revision:transfers.length,version:policy?.version},"Move "+ngn(commission)+" to your business test wallet?")}>Claim {ngn(commission)}</button></>:
 <form className="studio-grid" onSubmit={e=>{
  e.preventDefault();const f=e.currentTarget,b=new FormData(f),amount=minor(String(b.get("amount"))),kind=(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
  if(!kind)return;
  void save({kind,amount,revision:transfers.length,destination:b.get("destination")},kind==="fund"?"Add "+ngn(amount)+" in test funds?":"Withdraw "+ngn(amount)+" to "+b.get("destination")+" in simulation?",f);
 }}>
 <label>Amount (NGN)<input name="amount" type="number" step=".01" min=".01" max="1000000" required/></label>
 <label>Withdrawal destination<select name="destination"><option>Test bank • 0123</option><option>Test bank • 4567</option></select></label>
 <div className="rv-actions"><button className="rv-ctl" value="fund" disabled={busy}>Fund test wallet</button><button value="withdraw" className="rv-ctl primary" disabled={busy}>Withdraw</button></div></form>}
 {error&&<p role="alert">{error}</p>}
 <details className="mt-3"><summary>Test transactions</summary>{transfers.filter(t=>!rewards||t.kind==="commission").map(t=><div key={t.id} className="rv-spread border-b py-2"><span>{t.kind} · {t.destination} · {new Date(t.created_at).toLocaleDateString("en-GB")}</span><b>{ngn(t.amount)}</b></div>)}</details>
 </section>;
}
export function Ledger({desk,currency}:{desk:Desk;currency:string}){
 const {state,busy,error,save}=useFinance();
 const [account,filter]=useState("");
 const book=journal(desk,currency,state?.adjustments||[]);
 const [query,search]=useState(""),[from,start]=useState(""),[to,end]=useState("");
 const invalid=Boolean(from&&to&&from>to);
 const rows=book.lines.filter(x=>(!account||x.account===account)&&(!from||x.date>=from)&&(!to||x.date<=to)&&
   [x.ref,x.memo,x.account].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 const ready=Boolean(state&&!busy&&!error);
 const fmt=(v:number)=>money(v,currency);
 function exportRows(){
   if(!ready||!rows.length||invalid)return;
   const file=csv([["Date","Reference","Account","Description","Debit","Credit","Currency"],...rows.map(r=>[r.date,r.ref,r.account,r.memo,(r.debit/100).toFixed(2),(r.credit/100).toFixed(2),currency])]);
   const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([file],{type:"text/csv"}));a.download="ledger-"+currency+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 return <section className="panel">
 <div className="row"><h2>General ledger · {currency}</h2><button disabled={!ready||!rows.length||invalid} onClick={exportRows}>Export matching rows</button></div>
 <p>All dates · Visible issued documents, recorded payments and adjustments. Test transfers excluded.</p>
 {error&&<p role="alert">{error}</p>}
 {desk.role==="owner"&&state&&<details className="entry"><summary>New journal entry</summary>
 <form onSubmit={e=>{e.preventDefault();const f=e.currentTarget,b=Object.fromEntries(new FormData(f)),amount=minor(String(b.amount));
 void save({...b,kind:"journal",amount,currency},"Post "+fmt(amount)+" from "+b.credit+" to "+b.debit+"? Correct mistakes with a reversing entry.",f);}}>
 <div className="fields">{["debit","credit"].map((name,i)=><label key={name}>{i?"Credit":"Debit"}<select name={name} defaultValue={accounts[i]}>{accounts.map(a=><option key={a}>{a}</option>)}</select></label>)}
 <label>Amount<input name="amount" required type="number" min=".01" step=".01"/></label><label>Reason<input name="memo" maxLength={200} required/></label></div>
 <button className="primary" disabled={busy}>Post entry</button></form></details>}
 {state&&<div className="fields">{Object.entries({"Income":book.income,"Expenses":book.expenses,"Net profit":book.profit,"Assets":book.assets,"Liabilities":book.liabilities,"Equity":book.equity}).map(([k,v])=><div key={k}>{k}<strong className="block">{fmt(v)}</strong></div>)}</div>}
 {!state?<p role="status">Waiting for ledger adjustments.</p>:<><details open className="entry"><summary>Trial balance · {fmt(book.debit)} debit / {fmt(book.credit)} credit</summary>
 {book.balances.map(([a,v])=><div key={a} className="row"><button onClick={()=>filter(a)}>{a}</button><strong>{fmt(Math.abs(v))} {v<0?"Cr":"Dr"}</strong></div>)}</details>
 <h3>Reconciliation</h3>
 {book.issues.map((x,i)=><p className="alert" key={i}>{x}</p>)}
 {!book.issues.length&&<p>{!state?"Adjustments not loaded":!book.lines.length?"No postings in this currency.":"No internal discrepancies detected. Bank statement matching is separate."}</p>}
 <h3>Journal lines</h3>
 <p>These filters affect the table and CSV only. Totals and checks cover all dates.</p>
 <div className="fields">
 <label>Find entries<input type="search" placeholder="Reference, description or account" value={query} onChange={e=>search(e.target.value)}/></label>
 <label>From<input type="date" value={from} onChange={e=>start(e.target.value)}/></label>
 <label>Through<input type="date" value={to} onChange={e=>end(e.target.value)}/></label>
 <label>Account<select value={account} onChange={e=>filter(e.target.value)}><option value="">All accounts</option>{book.balances.map(([a])=><option key={a}>{a}</option>)}</select></label>
 </div>
 <div className="row">{invalid?<p role="alert">Choose an end date on or after the start date.</p>:<p role="status">{rows.length} of {book.lines.length} lines</p>}
 <button onClick={()=>{filter("");search("");start("");end("");}}>Clear filters</button></div>
 <div className="overflow-x-auto"><table><thead><tr>{["Date","Reference","Account","Debit","Credit"].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>
 {rows.map((r,i)=><tr key={i}><td>{r.date}</td><td>{r.ref}<small className="block">{r.memo}</small></td><td>{r.account}</td><td>{fmt(r.debit)}</td><td>{fmt(r.credit)}</td></tr>)}</tbody></table></div></>}
 </section>;
}
