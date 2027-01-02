"use client";

import {scheduleRead} from "@/lib/scheduleRead";
import { useBalancePrivacy } from "./BalancePrivacy";
import { useEffect, useState } from "react";
import {Orb} from "./V7Panels";
import {V7Icon} from "./V7Icon";
import Link from "next/link";

export interface CurrencyBalance {
  currency: "NGN" | "USD" | "GBP" | "EUR";
  flag: string;
  minor: number | string;
}

import {walletAmount} from "@/lib/wallet/amount";

export function BalanceEye({hidden}: {hidden: boolean}) {
  return <svg aria-hidden width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" /><circle cx="12" cy="12" r="3"/>
    {hidden && <path d="M3 3L21 21"/>}
  </svg>;
}

type HeroProps = {
  simulated?:boolean;
  account?:string;revision?:number;
  preferredCurrency?:string;
  balances: CurrencyBalance[];
  walletAllowed: boolean;
  streak: number;
};

export function BalanceHero(props:HeroProps) {
  const privacy = useBalancePrivacy();
  return <WalletHero {...props} privacy={privacy}/>;
}

export function WalletHero({
  simulated=false, privacy,account,revision=0,
  preferredCurrency,balances,
  walletAllowed,
  streak,
}: HeroProps & {privacy:ReturnType<typeof useBalancePrivacy>}) {
  const [currency, setCurrency] = useState<string>(preferredCurrency??balances[0]?.currency ?? "NGN");
  const [version,setVersion]=useState(revision);
  const [saving,setSaving]=useState(false);
  const [message,notice]=useState("");
  async function choose(next:string){
    if(saving||!balances.some(b=>b.currency===next))return;
    setCurrency(next);notice("");
    if(!account)return;
    setSaving(true);
    try{
      const res=await fetch("/api/settings/personal",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({account,key:"currency",value:next,revision:version})});
      if(!res.ok)throw Error();
      setVersion((await res.json()).revision);
    }catch{notice("Currency changed here only. Reload to check your saved setting.");}
    finally{setSaving(false);}
  }
  useEffect(()=>scheduleRead(()=>{
    if(preferredCurrency){setCurrency(preferredCurrency);return;}
    if(account)return;
    try {
      const preferred=localStorage.getItem("raviion.home.currency");
      if(preferred&&["NGN","USD","EUR","GBP"].includes(preferred))setCurrency(preferred);
    } catch { /* keep account default */ }
  }),[preferredCurrency,account]);
  const [hidden, setHidden] = privacy;
  const active = balances.find((b) => b.currency === currency) ?? balances[0];

  if(!active)return <section className="rv-panel" role="status">
    <h2>Wallet balance unavailable</h2>
    <p>No balance is available to show right now.</p>
    <Link className="underline" href="/transactions">View transaction history</Link>
  </section>;
  const foreign=walletAllowed&&simulated&&active.currency!=="NGN";
  const [whole,cents]=walletAmount(active.minor,active.currency).split(".");
  const money=(tab:string)=>walletAllowed?"/wallet/money?tab="+tab+"&currency="+active.currency:"/kyc";
  return <><section className="rv-balance v7-hero">
    <Orb/>
    <div className="v7-between">
      <button type="button" onClick={()=>setHidden(h=>!h)} aria-label={hidden?"Show balance":"Hide balance"}>
        {simulated?"Simulated balance":"Available balance"} <BalanceEye hidden={hidden}/>
      </button>
      <label>{active.flag} {active.currency}<V7Icon name="chevron-down" size={14}/>
        <select aria-label="Currency" value={active.currency} disabled={saving} onChange={e=>void choose(e.target.value)}>
          {balances.map(b=><option key={b.currency} value={b.currency}>{b.currency}</option>)}
        </select>
      </label>
    </div>
    <p>{hidden?"••••••":<>{whole}<span>.{cents}</span></>}</p>
    <small>{hidden?"Balance hidden":streak>0?streak+"-day streak":active.currency+" wallet"}</small>
    <footer className="personal-wallet-actions">
      <Link href={!walletAllowed?"/kyc":simulated?"/wallet/fund?currency="+active.currency:"/wallet/fund"}><V7Icon name="plus" size={17}/>Add money</Link>
      <Link href={money(foreign?"International":"Send")}><V7Icon name="arrow-up-right" size={17}/>Send</Link>
      <Link href={!simulated&&active.currency==="NGN"&&walletAllowed?"/wallet/naira-account":money("Receive")}><V7Icon name="arrow-down-left" size={17}/>Receive</Link>
      <Link href={money("Exchange")}><V7Icon name="arrow-left-right" size={17}/>Convert</Link>
    </footer>
  </section>
  {message&&<p role="status">{message}</p>}
  {account&&balances.length>1&&<section className="rv-panel mt-4">
    <div className="v7-between"><h2>My wallets</h2><Link href="/wallet">View all</Link></div>
    <div className="mt-3 grid grid-cols-3 gap-2">{balances.filter(b=>b.currency!==active.currency).map(b=>
      <button key={b.currency} type="button" disabled={saving} onClick={()=>void choose(b.currency)}
        className="min-w-0 rounded-xl border border-border-soft px-1 py-3 text-sm">
        {b.flag} {b.currency}<strong className="block break-all tabular-nums">{hidden?"••••":walletAmount(b.minor,b.currency)}</strong>
      </button>)}</div>
  </section>}</>;
}
