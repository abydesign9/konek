"use client";

import Link from "next/link";
import {useState,useEffect} from "react";
import {BalanceEye,type CurrencyBalance} from "./BalanceHero";
import {useBalancePrivacy} from "./BalancePrivacy";
import {V7Icon,type Glyph} from "./V7Icon";
import {walletAmount} from "@/lib/wallet/amount";
import {scheduleRead} from "@/lib/scheduleRead";

const codes=["GBP","USD","EUR","NGN"] as const;
type Code=typeof codes[number];
const names={GBP:"British pound",USD:"US dollar",EUR:"Euro",NGN:"Naira"};
const symbols={GBP:"£",USD:"$",EUR:"€",NGN:"₦"};

export function FourWallets({balances,preferredCurrency,home=false,walletAllowed=true,simulated=false}:{
  balances:CurrencyBalance[];preferredCurrency?:string;home?:boolean;walletAllowed?:boolean;simulated?:boolean;
}){
  const [source,ask]=useState("");
  const [choice,choose]=useState(preferredCurrency);
  const [hidden,mask]=useBalancePrivacy();
  useEffect(()=>scheduleRead(()=>{
    try {choose(preferredCurrency??localStorage.getItem("raviion.home.currency")??undefined)}catch{}
  }),[preferredCurrency]);
  const current=balances.find(b=>b.currency===choice)?.currency??balances[0]?.currency;
  if(!current)return <section className="rv-panel">Balance unavailable. <Link href="/transactions">View activity</Link></section>;
  function funds(c:Code){
    const b=balances.find(b=>b.currency===c);
    return !b?"Unavailable":hidden?"••••••":walletAmount(b.minor,c);
  }
  const local=current==="NGN";
  const details=local?"/wallet/naira-account":"/wallet/global-account/"+current.toLowerCase();
  const money=(tab:string)=>"/wallet/money?tab="+tab+(local?"":"&currency="+current);
  const actions:[Glyph,string,string][]=[
    ["plus","Add money",local?"/wallet/fund":details],
    ["arrow-up-right","Send",money("Send")],
    ["arrow-down-left","Receive",local?details:money("Receive")],
    ["repeat","Convert",money("Exchange")]
  ];
  const controls=<><div className="rf-actions">{actions.map(([icon,label,url])=>
    local&&walletAllowed&&(label==="Send"||label==="Convert")?
      <button key={label} aria-expanded={source===label} onClick={()=>ask(source===label?"":label)}>
        <div><V7Icon name={icon}/></div>{label}</button>:
    <Link key={label} href={walletAllowed?url:"/kyc"}><div><V7Icon name={icon}/></div>{label}</Link>)}</div>
    {local&&source&&<div className="rf-source">
      <strong>{source==="Send"?"Send to a naira account":"Convert to naira"}</strong>
      <small>Choose the wallet to pay from</small>
      {codes.filter(c=>c!=="NGN"&&balances.some(b=>b.currency===c)).map(c=>
        <Link key={c} href={money(source==="Send"?"Send":"Exchange")+"&currency="+c}>{c}</Link>)}
      {!balances.some(b=>b.currency!=="NGN")&&<Link href="/wallet/dollar-account">Receiving accounts</Link>}
      {source==="Send"&&<Link href="/wallet/withdraw">Withdraw NGN to my bank</Link>}
      <button onClick={()=>ask("")}>Close</button>
    </div>}</>;
  const selector=<select aria-label="Currency" value={current} onChange={e=>{ask("");choose(e.target.value)}}>
    {codes.map(c=><option key={c} value={c} disabled={!balances.some(b=>b.currency===c)}>{balances.find(b=>b.currency===c)?.flag} {c}</option>)}
  </select>;
  const eye=<button type="button" onClick={()=>mask(h=>!h)} aria-label={hidden?"Show balances":"Hide balances"}><BalanceEye hidden={hidden}/></button>;
  if(home)return <section className="rf">
    <div className="rf-hero"><div className="rf-line">{selector}{simulated?"Simulated":"Available"} balance{eye}</div>
      <strong>{funds(current)}</strong>{controls}</div>
    <div className="rf-head"><h2>My wallets</h2><Link href="/wallet">View all</Link></div>
    <div className="rf-strip">{codes.filter(c=>c!==current).map(c=>
      <button key={c} disabled={!balances.some(b=>b.currency===c)} onClick={()=>{ask("");choose(c)}}>
        <i>{symbols[c]}</i><span><small>{c}</small><strong>{funds(c)}</strong></span>
      </button>)}</div>
  </section>;
  const tools:[Glyph,string,string,string][]=[
    ["receipt","Statements","Select dates · "+current,"/wallet/history?currency="+current],
    ["plus","Receiving accounts","View receiving options","/wallet/dollar-account"],
    ["history","All activity","","/transactions"],
    ["landmark","Withdraw to my bank","NGN wallet","/wallet/withdraw"],
    ["wallet","Account details",names[current],details],
    ["target","Goals","","#goals"],
    ["clock","Recurring payments","","/wallet/recurring"],
    ["wallet","NGN deposits and withdrawals","","/wallet/activity"],
    ["search","Find a payment","","/wallet/recovery"],
    ["arrow-down-left","Request a payment","",money("Request")]
  ];
  return <section className="rf">
    <div className="rf-services-head"><h1>Wallets</h1><Link aria-label="Return home" href="/home"><V7Icon name="house"/></Link><Link aria-label="Search activity" href="/transactions"><V7Icon name="search"/></Link></div><p>Choose a currency to see your balance, receiving details and transactions.</p>
    <div className="rf-line rf-picker">{selector}{eye}</div>{controls}
    {codes.map(c=><button key={c} className="rf-row" disabled={!balances.some(b=>b.currency===c)} aria-pressed={c===current} onClick={()=>{ask("");choose(c)}}>
      <span className="rf-symbol">{symbols[c]}</span><span className="rf-copy"><strong>{names[c]}</strong>
      <small>{c} · {c===current?"Selected":balances.some(b=>b.currency===c)?"Select wallet":"Unavailable"}</small></span>
      <strong>{funds(c)}</strong></button>)}
    <div className="rf-head"><h2>Tools</h2></div>
    {tools.map(([icon,title,desc,url])=><Link key={title} href={url} className="rf-row">
      <span className="rf-symbol"><V7Icon name={icon}/></span><span className="rf-copy">{title}<small>{desc}</small></span><V7Icon name="chevron-right" size={17}/></Link>)}
  </section>;
}
