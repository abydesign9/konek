"use client";

import { useBalancePrivacy } from "./BalancePrivacy";
import { useEffect, useState } from "react";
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
  balances,
  walletAllowed,
  streak,
}: {
  balances: CurrencyBalance[];
  walletAllowed: boolean;
  streak: number;
}) {
  const [currency, setCurrency] = useState<string>(balances[0]?.currency ?? "NGN");
  useEffect(()=>{
    try {
      const preferred=localStorage.getItem("raviion.home.currency");
      if(preferred&&["NGN","USD","EUR","GBP"].includes(preferred))setCurrency(preferred);
    } catch { /* keep account default */ }
  },[]);
  const [hidden, setHidden] = useBalancePrivacy();
  const active = balances.find((b) => b.currency === currency) ?? balances[0];

  const compact = hidden || balances.every(b => fmt(b.minor, b.currency).length <= 11);

  return (
    <div className="rv-balance overflow-hidden rounded-2xl bg-white raviion-card-shadow">
      <div className="raviion-hero px-4 pb-4 pt-2 text-white sm:px-6">
        <div className="relative z-10 flex items-center justify-between gap-2">
          <button type="button" onClick={() => setHidden(h => !h)}
            aria-label={hidden ? "Show balance" : "Hide balance"}
            className="flex min-h-11 items-center gap-2 text-sm font-medium">
            Available balance <BalanceEye hidden={hidden} />
          </button>
          <Link href="/transactions" className="flex min-h-11 shrink-0 items-center gap-1 text-xs font-semibold">History <span aria-hidden>›</span></Link>
        </div>
        <p className="relative z-10 break-all text-[clamp(1.5rem,7.6vw,2rem)] font-bold leading-tight tracking-tight">
          {hidden ? "••••••" : fmt(active?.minor ?? 0, active?.currency ?? "NGN")}
        </p>
        <div className={`relative z-10 mt-3 grid grid-cols-2 gap-1.5 py-1 ${compact ? "min-[390px]:grid-cols-4" : ""}`}>
          {balances.map(b => {
            const selected = b.currency === active?.currency;
            return <button type="button" key={b.currency} aria-pressed={selected} onClick={() => setCurrency(b.currency)}
              className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-xs font-semibold focus-visible:outline-white focus-visible:outline-offset-[-3px] ${selected ? "bg-white text-indigo" : "bg-white/15 hover:bg-white/25"}`}>
              <span><span aria-hidden>{b.flag} </span>{b.currency}</span>
              <span className="max-w-full break-all text-[10px] leading-4">{hidden ? "••••" : fmt(b.minor,b.currency)}</span>
            </button>;
          })}
        </div>
        {streak > 0 && <p className="relative z-10 mt-1 text-xs font-semibold">{streak}-day streak</p>}
      </div>
      <div className="grid grid-cols-4 gap-1 p-2 text-center text-xs font-semibold text-indigo">
        {[
          {href: walletAllowed ? "/wallet/fund" : "/kyc", label: walletAllowed ? "Add money" : "Verify to fund", path: "M12 5v14M5 12h14"},
          {href: walletAllowed ? "/wallet/money?tab=Send" : "/kyc", label: "Send", path:"M5 19 19 5M5 5h14v14"},
          {href: walletAllowed ? "/wallet/withdraw" : "/kyc", label: "Withdraw", path: "M5 19 19 5M6 5h13v13"},
          {href: "/wallet/dollar-account", label: "Accounts", path: "M3 9 12 4 21 9H3ZM6 12v5m6-5v5m6-5v5M3 20h18"}
        ].map(({href,label,path}) => <Link key={label} href={href} className="raviion-tile flex flex-col items-center gap-1 px-1 hover:text-raviion-green">
          <svg aria-hidden className="h-8 w-8 rounded-full bg-raviion-green/10 p-1.5 text-indigo" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>
          {label}
        </Link>)}
      </div>
    </div>
  );
}
