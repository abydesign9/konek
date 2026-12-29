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
  minor: number;
}

const SYMBOL: Record<string, string> = { NGN: "₦", USD: "$", GBP: "£", EUR: "€" };

function fmt(minor: number, currency: string) {
  return `${SYMBOL[currency] ?? ""}${(minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function BalanceEye({hidden}: {hidden: boolean}) {
  return <svg aria-hidden width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" /><circle cx="12" cy="12" r="3"/>
    {hidden && <path d="M3 3L21 21"/>}
  </svg>;
}

export function BalanceHero({
  preferredCurrency,balances,
  walletAllowed,
  streak,
}: {
  preferredCurrency?:string; balances: CurrencyBalance[];
  walletAllowed: boolean;
  streak: number;
}) {
  const [currency, setCurrency] = useState<string>(preferredCurrency??balances[0]?.currency ?? "NGN");
  useEffect(()=>scheduleRead(()=>{
    if(preferredCurrency){setCurrency(preferredCurrency);return;}
    try {
      const preferred=localStorage.getItem("raviion.home.currency");
      if(preferred&&["NGN","USD","EUR","GBP"].includes(preferred))setCurrency(preferred);
    } catch { /* keep account default */ }
  }),[preferredCurrency]);
  const [hidden, setHidden] = useBalancePrivacy();
  const active = balances.find((b) => b.currency === currency) ?? balances[0];

  if(!active)return null;
  const [whole,cents]=fmt(active.minor,active.currency).split(".");
  return <section className="rv-balance v7-hero">
    <Orb/>
    <div className="v7-between">
      <button type="button" onClick={()=>setHidden(h=>!h)} aria-label={hidden?"Show balance":"Hide balance"}>
        {process.env.NEXT_PUBLIC_TEST_CHECKOUT==="true"?"Simulated balance":"Available balance"} <BalanceEye hidden={hidden}/>
      </button>
      <label>{active.flag} {active.currency}<V7Icon name="chevron-down" size={14}/>
        <select aria-label="Currency" value={active.currency} onChange={e=>setCurrency(e.target.value)}>
          {balances.map(b=><option key={b.currency} value={b.currency}>{b.currency}</option>)}
        </select>
      </label>
    </div>
    <p>{hidden?"••••••":<>{whole}<span>.{cents}</span></>}</p>
    <small>{hidden?"Balance hidden":streak>0?streak+"-day streak":active.currency+" wallet"}</small>
    <footer>
      <Link href={walletAllowed?"/wallet/fund":"/kyc"}><V7Icon name="plus" size={17}/>{walletAllowed?"Add money":"Verify to fund"}</Link>
      <Link href={walletAllowed?"/wallet/money?tab=Send":"/kyc"}><V7Icon name="arrow-up-right" size={17}/>Send</Link>
    </footer>
  </section>;
}
