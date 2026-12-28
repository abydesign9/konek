"use client";
import { businessFetch } from "@/lib/business/scopedFetch";

import Link from "next/link";
import { BalanceEye } from "@/components/BalanceHero";
import { useEffect, useState } from "react";

interface Balance {
  currency: "NGN" | "USD" | "GBP" | "EUR";
  minor: number;
}

const SYMBOL: Record<string, string> = { NGN: "₦", USD: "$", GBP: "£", EUR: "€" };
const FLAG: Record<string, string> = { NGN: "🇳🇬", USD: "🇺🇸", GBP: "🇬🇧", EUR: "🇪🇺" };

function fmt(minor: number, currency: string) {
  return `${SYMBOL[currency] ?? ""}${(minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// The business's own wallet — a separate ledger from the owner's personal
// wallet. The owner can top it up from their personal wallet (an in-app
// transfer). Dedicated inflow account numbers arrive with the payment provider.
type CardSummary={available?:string;label:string|null;brand:string;last4:string;currency:string;status:string};
export function BusinessWallet({children,name,performance}: {children?: React.ReactNode;name?:string;performance?:React.ReactNode}) {
  const [card,setCard]=useState<CardSummary|null>();
  const [cardError,failCard]=useState(false);
  const [loadError,failLoad]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    async function currentCard(){
      async function cards(url:string){
        const r=await businessFetch(url,{signal:ctrl.signal,cache:"no-store"});
        if(!r.ok)throw Error();
        const d=await r.json();
        if(!Array.isArray(d.cards))throw Error();
        return d.cards;
      }
      const [current]=await cards("/api/business/cards/service");
      if(current)return {available:current.available,label:current.label||current.full_name,brand:current.form,last4:current.ending,
        currency:current.currency,status:current.lost?"Lost":current.blocked?"Blocked":current.state};
      return (await cards("/api/business/cards"))[0]??null;
    }
    currentCard().then(card=>{if(!ctrl.signal.aborted)setCard(card);})
      .catch(()=>{if(!ctrl.signal.aborted)failCard(true);});
    return ()=>ctrl.abort();
  },[]);
  const [balances, setBalances] = useState<Balance[] | null>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(()=>{
    if(hidden)return;
    let timer:number;
    const conceal=()=>setHidden(true);
    const reset=()=>{window.clearTimeout(timer);timer=window.setTimeout(conceal,30000);};
    const visibility=()=>{if(document.hidden)conceal();};
    reset();
    window.addEventListener("blur",conceal);
    window.addEventListener("pagehide",conceal);
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pointerdown",reset);
    window.addEventListener("keydown",reset);
    return ()=>{
      window.clearTimeout(timer);
      window.removeEventListener("blur",conceal);
      window.removeEventListener("pagehide",conceal);
      document.removeEventListener("visibilitychange",visibility);
      window.removeEventListener("pointerdown",reset);
      window.removeEventListener("keydown",reset);
    };
  },[hidden]);
  const [isOwner, setIsOwner] = useState(false);
  const [confirmed,confirmSource]=useState(false);
  const [funding, setFunding] = useState(false);
  const [currency, setCurrency] = useState<Balance["currency"]>("NGN");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(()=>{
    const clear=()=>{setHidden(true);setFunding(false);setAmount("");confirmSource(false);};
    window.addEventListener("konek:workspace-picker",clear);
    return ()=>window.removeEventListener("konek:workspace-picker",clear);
  },[]);
  function load() {
    failLoad(false);
    businessFetch("/api/business/accounts",{cache:"no-store"})
      .then((r) => {if(!r.ok)throw Error();return r.json();})
      .then((d) => {
        setBalances(d.balances ?? []);
        setIsOwner(!!d.isOwner);
      })
      .catch(() => {failLoad(true);setBalances(null);setIsOwner(false);});
  }
  useEffect(load, []);

  async function submitFund() {
    setError(null);
    setMsg(null);
    const minor = Math.round(Number(amount) * 100);
    if (!Number.isInteger(minor) || minor <= 0) {
      setError("Enter a valid amount");
      return;
    }
    setBusy(true);
    const res = await businessFetch("/api/business/fund", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency, amountMinor: minor, idempotencyKey: crypto.randomUUID() }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(d.error ?? "Could not add funds");
      return;
    }
    setMsg(`Added ${fmt(minor, currency)} to your business wallet.`);
    setAmount("");
    setFunding(false);
    load();
  }

  const balance=balances?.find(b=>b.currency===currency);
  return (
    <section className="mt-4" id="accounts">
     <div className="rv-account-grid">
      <div className="rv-surface rv-business-balance">
       <div className="rv-spread"><b>Available balance</b>
        <div className="rv-currencies" role="group" aria-label="Account currency">
        {(["NGN","USD","EUR","GBP"] as const).map(code=><button type="button" key={code} aria-pressed={currency===code}
          disabled={busy} onClick={()=>{setCurrency(code);setAmount("");setError(null);setFunding(false);}}>{code}</button>)}
        </div></div>
       <div className="rv-amount">
        {loadError?<button className="rv-ctl" onClick={load}>Balances unavailable · Retry</button>:!balances?<small>Loading balance…</small>:
         !balance?<small>No {currency} balance available</small>:<strong>{hidden?"••••••":currency+" "+(balance.minor/100).toLocaleString("en-NG",{maximumFractionDigits:2})}</strong>}
        {(balance||card?.available!=null)&&<button className="rv-eye" aria-label={hidden?"Show business balances":"Hide business balances"} onClick={()=>setHidden(v=>!v)}><BalanceEye hidden={hidden}/></button>}
       </div>
       <p>{name} · {currency} wallet</p>
       <div className="rv-spread"><span>Pending <b>Unavailable</b></span><span>Reserved <b>Unavailable</b></span></div>
       <div className="rv-actions">
         <a className="rv-ctl primary" href="#receive">Receive</a>
         <Link className="rv-ctl" href="/business/vendors">{currency==="NGN"?"Send":"NGN vendors"}</Link>
         {isOwner&&!funding&&<button type="button" className="rv-ctl" onClick={()=>{confirmSource(false);setFunding(true);setMsg(null);setError(null);}}>Add funds</button>}
         <Link className="rv-ctl" href="/business/reports">Reports</Link>
       </div>
      </div>
      <div className="rv-surface rv-card-summary">
       <div className="rv-spread"><h2>Business card</h2>{card&&<span className="rv-state">{card.status}</span>}</div>
       {card?<div className="rv-plastic">
        <div className="rv-spread"><strong>Ravion <small>BUSINESS</small></strong><em>{card.brand}</em></div>
        <span className="rv-chip" aria-hidden="true"/>
        <div className="rv-pan">••••　••••　••••　{/^\d{4}$/.test(card.last4)?card.last4:"••••"}</div>
        <div className="rv-spread"><span>{card.label||name}</span><span>{card.currency}</span></div>
       </div>:<div className="rv-plastic rv-empty-card"><strong>Ravion <small>BUSINESS</small></strong>
         <p>{cardError?"Card details unavailable":card===null?"No business card on file":"Loading cards…"}</p></div>}
       <div className="rv-spread"><span>{card?.available!=null&&/^\d+$/.test(card.available)&&Number.isSafeInteger(Number(card.available))?
         <>Available · <b>{hidden?"••••••":card.currency+" "+(Number(card.available)/100).toLocaleString("en-NG",{maximumFractionDigits:2})}</b></>:card?"Only the last four digits are shown.":"Business cards"}</span><Link href="/business/cards">Manage</Link></div>
      </div>
     </div>
      {msg && <p className="mt-3 rounded-xl bg-raviion-green/10 px-4 py-2.5 text-sm font-semibold text-raviion-green">{msg}</p>}

      {funding && (
        <div className="raviion-card-shadow mt-3 rounded-2xl border border-indigo/10 bg-white p-4">
          <p className="mb-2 text-sm font-semibold text-indigo">Move money from your personal wallet</p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={currency}
              onChange={(e) => {confirmSource(false);setCurrency(e.target.value as Balance["currency"]);}}
              aria-label="Currency" className="rounded-xl border border-indigo/15 px-3 py-2.5 text-sm"
            >
              {(["NGN", "USD", "GBP", "EUR"] as const).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              value={amount}
              inputMode="decimal"
              onChange={(e) => {confirmSource(false);setAmount(e.target.value.replace(/[^\d.]/g, ""));}}
              aria-label="Amount" placeholder="Amount"
              className="min-w-0 flex-1 rounded-xl border border-indigo/15 px-4 py-2.5 text-sm"
            />
            <label className="w-full text-sm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>confirmSource(e.target.checked)}/> Use {currency} {amount||"—"} from my personal {currency} wallet. No currency conversion.</label>
            <button
              onClick={submitFund}
              disabled={busy || !amount || !confirmed}
              className="rounded-xl bg-indigo px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Adding…" : "Add"}
            </button>
            <button onClick={() => setFunding(false)} className="px-2 py-2.5 text-sm text-indigo/60">Cancel</button>
          </div>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <p className="mt-2 text-xs text-indigo/45">
            Comes out of your personal wallet.
          </p>
        </div>
      )}

      {performance}
      <div className="xl:mt-5 xl:grid xl:grid-cols-[3fr_2fr] xl:gap-5">
        {children}
        <BusinessReceivingAccounts isOwner={isOwner} />
      </div>
    </section>
  );
}

interface VirtualAccount {
  id: string;
  currency: "NGN" | "USD";
  account_number: string;
  bank_name: string | null;
  status: string;
}

// Dedicated account numbers external payers can send to directly — the
// business equivalent of a personal Naira/dollar account.
function BusinessReceivingAccounts({ isOwner }: { isOwner: boolean }) {
  const [accounts, setAccounts] = useState<VirtualAccount[] | null>(null);
  const [busyCurrency, setBusyCurrency] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load() {
    setAccounts(null);
    setError(null);
    businessFetch("/api/business/virtual-accounts")
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d) => {
        if (!Array.isArray(d.accounts)) throw new Error();
        setAccounts(d.accounts);
      })
      .catch(() => setError("Receiving accounts are unavailable."));
  }
  useEffect(load, []);

  async function provision(currency: "NGN" | "USD") {
    setError(null);
    setBusyCurrency(currency);
    try {
      const res = await businessFetch("/api/business/virtual-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currency }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? "Could not open that account");
        return;
      }
      load();
    } catch {
      setAccounts(null);
      setError("Account status unknown. Refresh the list to check.");
    } finally {
      setBusyCurrency(null);
    }
  }

  const have = new Set((accounts ?? []).map((a) => a.currency));

  return (
    <div id="receive" className="rv-surface mt-4 min-w-0 xl:mt-0 xl:rounded-2xl xl:bg-white xl:p-5 xl:shadow-sm">
      <h2 className="mb-2 text-base font-bold text-indigo">Receiving accounts</h2>
      <p className="mb-3 text-xs text-indigo/70">
        Dedicated account numbers so clients and partners can pay the business directly.
      </p>

      <div className="flex flex-col gap-2.5">
        {accounts === null && (error ? (
          <button type="button" onClick={load} className="min-h-11 text-left text-sm font-semibold text-indigo underline">Refresh accounts</button>
        ) : <p role="status" className="text-sm text-text-secondary">Loading receiving accounts…</p>)}
        {!isOwner && accounts?.length === 0 && !error && (
          <p className="text-sm text-text-secondary">No receiving accounts to display.</p>
        )}
        {(accounts ?? []).map((a) => (
          <div key={a.id} className="raviion-card-shadow flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo/10 bg-white px-4 py-3.5">
            <div className="min-w-0 break-words">
              <p className="text-xs font-semibold text-text-secondary">{FLAG[a.currency]} {a.currency}{a.bank_name ? " · " + a.bank_name : ""}</p>
              <p className="mt-0.5 font-heading text-base font-bold tabular-nums text-indigo">{a.status==="active"&&a.account_number?a.account_number:a.status==="pending"?"Awaiting issuance · Receiving details unavailable":"Receiving unavailable"}</p>
            </div>
            <span className="rounded-full bg-raviion-green/10 px-2.5 py-1 text-[11px] font-semibold text-raviion-green">{a.status}</span>
          </div>
        ))}

        {accounts?.some(a=>a.status==="pending")&&<button className="text-left text-sm font-semibold underline" type="button" onClick={load}>Refresh issuance status</button>}
        {isOwner && accounts !== null &&
          (["NGN", "USD"] as const)
            .filter((c) => !have.has(c))
            .map((c) => (
              <button
                key={c}
                onClick={() => provision(c)}
                disabled={busyCurrency !== null}
                className="raviion-tile flex items-center justify-between rounded-2xl border border-dashed border-indigo/20 px-4 py-3.5 text-left disabled:opacity-50"
              >
                <span className="text-sm font-semibold text-indigo">
                  {FLAG[c]} {c} receiving account
                </span>
                <span className="shrink-0 whitespace-nowrap text-sm font-semibold text-raviion-green">{busyCurrency === c ? "Opening…" : "Open →"}</span>
              </button>
            ))}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
