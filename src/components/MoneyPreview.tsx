"use client";
import Link from "next/link";
import {useState} from "react";
import {Demo} from "./Demo";
import {parseNaira} from "@/lib/wallet/parseNaira";

type Recipient={id:string;display_name:string;ending:string};
const field="mt-1 min-h-12 w-full rounded-xl border border-border-soft bg-white px-4 text-base";
export function MoneyPreview({tab,recipients}:{tab:string;recipients:Recipient[]}){
  const [local,setLocal]=useState(true);
  const [amount,setAmount]=useState("");
  const [recipient,setRecipient]=useState("");
  const [search,setSearch]=useState("");
  const [review,setReview]=useState(false);
  const [name,setName]=useState("");
  const [bank,setBank]=useState("");
  const [ending,setEnding]=useState("");
  const selected=recipients.find(r=>r.id===recipient);
  if(tab==="Activity")return null;
  if(tab!=="Send"){
    const info=tab==="Receive"?["Receive money","Review your account details and available currencies before sharing any information.","/wallet/dollar-account","View accounts"]:
      tab==="Request"?["Request money","Payment requests are coming soon. You can check the status of past requests in your wallet.","/transactions","View activity"]:
      ["Exchange currencies","Currency exchange is coming soon. Check your currency balances and recent activity in Wallets.","/wallet","View wallets"];
    return <section className="rv-panel"><h2>{info[0]}</h2><p className="my-3">{info[1]}</p><Link className="font-semibold text-[#5144dc]" href={info[2]}>{info[3]} →</Link></section>;
  }
  const minor=parseNaira(amount);
  const symbol=local?"₦":"£";
  const matches=recipients.filter(r=>r.display_name.toLowerCase().includes(search.toLowerCase())||r.ending.includes(search));
  return <section className="rv-panel">
    <p className="mb-2 text-xs font-bold uppercase tracking-widest text-[#5144dc]">Preview only · {local?"Nigeria":"UK to Nigeria"}</p>
    <h2>{review?"Review transfer":"Send money"}</h2>
    <p className="mb-4">No money will move. This preview does not verify or save a bank account.</p>
    {review?<div className="grid gap-4">
      <strong className="font-heading text-3xl">{symbol}{((minor||0)/100).toLocaleString("en-NG",{minimumFractionDigits:2})}</strong>
      <p className="break-words">{selected?.display_name||name} · {selected?"Saved recipient":bank} •••• {selected?.ending||ending}</p>
      <p>{local?"Fees and the final total are unavailable while transfers are paused.":"Exchange rate, fees and the final naira amount are unavailable while transfers are paused."}</p>
      {local&&!!minor&&<Demo path="/wallet/money" initialAmount={minor}/>}
      <button className={field} onClick={()=>setReview(false)}>Edit details</button>
    </div>:<div className="grid gap-4">
      <label>Send from<select className={field} value={local?"NGN":"GBP"} onChange={e=>{setLocal(e.target.value==="NGN");setAmount("");setRecipient("");}}>
        <option value="NGN">Nigeria · NGN</option><option value="GBP">United Kingdom · GBP</option>
      </select></label>
      <label>Find a saved recipient<input type="search" className={field} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name or last four digits"/></label>
      <div className="flex flex-wrap gap-2">
        <button className="rounded-xl border p-3 aria-pressed:bg-indigo aria-pressed:text-white" aria-pressed={!selected} onClick={()=>setRecipient("")}>+ New recipient</button>
        {matches.map(r=><button className="rounded-xl border p-3 aria-pressed:bg-indigo aria-pressed:text-white" key={r.id} aria-pressed={recipient===r.id} onClick={()=>setRecipient(r.id)}>{r.display_name} •••• {r.ending}</button>)}
      </div>
      {!matches.length&&<p>{search?"No matching recipients.":"No saved bank recipients."}</p>}
      {!selected&&<>
        <label>Recipient name<input autoComplete="off" className={field} value={name} maxLength={70} onChange={e=>setName(e.target.value)}/></label>
        <label>Bank<input autoComplete="off" className={field} value={bank} maxLength={60} onChange={e=>setBank(e.target.value)}/></label>
        <label>Last four account digits only<input autoComplete="off" className={field} value={ending} maxLength={4} inputMode="numeric" onChange={e=>setEnding(e.target.value.replace(/\D/g,""))}/></label>
      </>}
      <label>Amount in {local?"NGN":"GBP"}<input className={field} inputMode="decimal" placeholder="0.00" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      <div className="grid grid-cols-3 gap-2">{(local?[1000,5000,10000]:[25,50,100]).map(n=><button key={n} className={field} onClick={()=>setAmount(String(n))}>{symbol}{n.toLocaleString("en-NG")}</button>)}</div>
      <button className="rounded-xl bg-indigo p-4 font-semibold text-white disabled:opacity-50" disabled={!minor||(!selected&&(!name.trim()||!bank.trim()||ending.length!==4))} onClick={()=>setReview(true)}>Review details</button>
    </div>}
  </section>;
}
