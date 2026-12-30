"use client";
import {TestCash} from "@/app/business/Finance";
import {scheduleRead} from "@/lib/scheduleRead";
import { businessFetch } from "@/lib/business/scopedFetch";

import Link from "next/link";
import { BalanceEye } from "@/components/BalanceHero";
import { useEffect, useRef, useState } from "react";

import {minor,money} from "@/lib/books/math";

interface Balance {
  currency: "NGN" | "USD" | "GBP" | "EUR";
  minor: number;
}

const FLAG: Record<string, string> = { NGN: "🇳🇬", USD: "🇺🇸", GBP: "🇬🇧", EUR: "🇪🇺" };

type CardSummary={available?:string;label:string|null;brand:string;last4:string;currency:string;status:string};
export function BusinessWallet({children,name,performance,training=false}: {training?:boolean;children?: React.ReactNode;name?:string;performance?:React.ReactNode}) {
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
  const [activity,events]=useState<{id:string;currency:string;amount_minor:string;created_at:string}[]>([]);
  const [direction,filter]=useState("All");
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
  const [currency, setCurrency] = useState<Balance["currency"]>("NGN");
  useEffect(()=>{
    const clear=()=>{setHidden(true);};
    window.addEventListener("konek:workspace-picker",clear);
    return ()=>window.removeEventListener("konek:workspace-picker",clear);
  },[]);
  function load() {
    failLoad(false);
    businessFetch("/api/business/accounts",{cache:"no-store"})
      .then((r) => {if(!r.ok)throw Error();return r.json();})
      .then((d) => {
        events(d.activity??[]);
        setBalances(d.balances ?? []);
        setIsOwner(!!d.isOwner);
      })
      .catch(() => {failLoad(true);setBalances(null);setIsOwner(false);});
  }
  useEffect(() => scheduleRead(load), []);

  const recent=activity.filter(x=>x.currency===currency&&(direction==="All"||(direction==="Money in"?Number(x.amount_minor)>0:Number(x.amount_minor)<0)));
  const balance=balances?.find(b=>b.currency===currency);
  return (
    <section className="mt-4" id="accounts">
     <div className="rv-account-grid">
      <div className="rv-surface rv-business-balance">
       <div className="rv-spread"><b>Available balance</b>
        <div className="rv-currencies" role="group" aria-label="Account currency">
        {(["NGN","USD","EUR","GBP"] as const).map(code=><button type="button" key={code} aria-pressed={currency===code}
          onClick={()=>setCurrency(code)}>{code}</button>)}
        </div></div>
       <div className="rv-amount">
        {loadError?<button className="rv-ctl" onClick={load}>Balances unavailable · Retry</button>:!balances?<small>Loading balance…</small>:
         !balance?<small>No {currency} balance available</small>:<strong>{hidden?"••••••":currency+" "+(balance.minor/100).toLocaleString("en-NG",{maximumFractionDigits:2})}</strong>}
        {(balance||card?.available!=null)&&<button className="rv-eye" aria-label={hidden?"Show business balances":"Hide business balances"} onClick={()=>setHidden(v=>!v)}><BalanceEye hidden={hidden}/></button>}
       </div>
       <p>{name} · {currency} wallet</p>
       <div className="rv-actions">
         {training&&isOwner&&name&&balance&&<OwnerFunding key={currency} currency={currency} name={name} refresh={load}/>}
         <a className="rv-ctl primary" href="#receive">Receive</a>
         <Link className="rv-ctl" href="/business/vendors">{currency==="NGN"?"Send":"NGN vendors"}</Link>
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
      <details className="rv-surface mt-4" id="wallet-help">
        <summary className="cursor-pointer text-sm font-semibold">Help &amp; support</summary>
        <h3 className="mt-4 font-semibold">Waiting for a transfer?</h3>
        <p className="my-2 text-sm">Check the reference and status in transfer history before sending again. A pending payment can still complete.</p>
        <div className="rv-actions"><Link className="rv-ctl" href="/business/vendors">Transfer history</Link>
          <Link className="rv-ctl" href="/business/security">Review workspace activity</Link>
          <Link className="rv-ctl" href="/business/support">Contact support</Link></div>
        <p className="mt-3 text-sm">Share only the reference. Keep passwords, card details and authentication codes private.</p>
      </details>
      {performance}
      <section id="wallet-activity" className="rv-surface my-4 scroll-mt-24"><div className="rv-spread flex-wrap gap-3"><h2>Wallet activity</h2>
       {isOwner&&<div className="rv-actions">{["All","Money in","Money out"].map(k=><button className={direction===k?"rv-ctl primary":"rv-ctl"} aria-pressed={direction===k} key={k} onClick={()=>filter(k)}>{k}</button>)}</div>}</div>
       {!isOwner?<p className="mt-3">Wallet history is available to the business owner.</p>:<>
       <div className="rv-spread flex-wrap gap-2 my-3"><small>{recent.length} matching · Last 50 entries across currencies</small>
       <Link className="rv-ctl" href={"/business/reports?currency="+currency+"#statement"}>View {currency} statement →</Link></div>
       {!recent.length&&<p className="py-5 text-center">No matching transactions</p>}
       {recent.map(x=><div className="rv-spread py-3 border-t" key={x.id}><span>{Number(x.amount_minor)>0?"Money in":"Money out"} · {new Date(x.created_at).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})} UTC</span><b>{hidden?"••••••":money(Number(x.amount_minor),currency)}</b></div>)}</>}
      </section>
      {isOwner&&currency==="NGN"&&<TestCash/>}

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
  useEffect(() => scheduleRead(load), []);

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

function OwnerFunding({currency,name,refresh}:{currency:string;name:string;refresh:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const locked=useRef(false);
  const [raw,edit]=useState("");
  const [stage,go]=useState<"entry"|"review"|"sending"|"unknown"|"done">("entry");
  const [message,notify]=useState("");
  const [failure,fail]=useState("");
  const [attempt,remember]=useState("");
  const amount=minor(raw);
  const fixed=stage==="sending"||stage==="unknown";
  const storage=()=>{
    const root=document.querySelector<HTMLElement>("[data-business-scope]")?.dataset;
    if(!root?.businessScope||!root.workspaceUser)throw Error();
    return "rv.fund."+root.workspaceUser+"."+root.businessScope+"."+currency;
  };
  function start(){
    notify("");fail("");
    try{
      const saved=sessionStorage.getItem(storage());
      if(saved){
        const prior=JSON.parse(saved);
        if(typeof prior.raw!=="string"||minor(prior.raw)<=0||typeof prior.id!=="string"||!/^[a-f0-9-]{36}$/.test(prior.id))throw Error();
        edit(prior.raw);remember(prior.id);go("unknown");
      }else{edit("");go("entry");}
    }catch{fail("Session storage is unavailable. Check recent activity before funding.");return;}
    dialog.current?.showModal();
  }
  async function submit(){
    if(locked.current||!["review","unknown"].includes(stage)||amount<=0||!attempt)return;
    locked.current=true;
    let sent=false;
    try{
      const key=storage();
      const payload=JSON.stringify({id:attempt,raw});
      const prior=sessionStorage.getItem(key);
      if(prior&&prior!==payload)throw Error();
      sessionStorage.setItem(key,payload);
      go("sending");notify("");sent=true;
      const response=await businessFetch("/api/business/fund",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({idempotencyKey:attempt,currency,amountMinor:amount}),signal:AbortSignal.timeout(15000)});
      const data=await response.json();
      if(!response.ok||data.ok!==true){
        if(response.status!==400||stage==="unknown")throw Error();
        sessionStorage.removeItem(key);go("entry");notify("Funding declined. Check your test balance and amount.");return;
      }
      sessionStorage.removeItem(key);go("done");refresh();
    }catch{
      if(sent)go("unknown");
      else notify("Could not save this request. Close and reopen to check its status.");
    }finally{locked.current=false;}
  }
  return <>
    <button type="button" className="rv-ctl" aria-haspopup="dialog" onClick={start}>Add funds</button>
    {failure&&<p role="alert">{failure}</p>}
    <dialog ref={dialog} className="m-auto w-full max-w-md rounded-2xl bg-white p-5 text-indigo backdrop:bg-black/40" aria-labelledby="fund-title"
      onCancel={e=>{if(locked.current)e.preventDefault();}}>
      <h2 id="fund-title" className="text-xl font-bold">{{entry:"Add funds",review:"Review funding",sending:"Recording test transfer",unknown:"Check test transfer",done:"Test transfer recorded"}[stage]}</h2>
      <p className="my-3 text-sm">Test wallets only. No real money moves.</p>
      <div className="rounded-xl bg-slate-50 p-4 text-sm">
        <p>From · Your personal {currency} test wallet</p>
        <p className="mt-2 break-words">To · {name} · {currency}</p>
        {stage!=="entry"&&<strong className="block mt-4 text-lg">{money(amount,currency)}</strong>}
      </div>
      {stage==="entry"&&<label className="my-4 block">Amount · {currency}
        <input inputMode="decimal" className="block w-full rounded-xl border p-3" value={raw} onChange={e=>edit(e.target.value)} placeholder="0.00"/>
      </label>}
      {stage==="unknown"&&<p role="status">Confirmation unavailable. Retry this same reference to avoid recording the transfer twice.</p>}
      {fixed||stage==="done"?<p className="my-3 break-all text-xs">Reference · {attempt}</p>:null}
      {message&&<p role="alert">{message}</p>}
      <div className="rv-actions mt-4">
        {stage==="entry"&&<button type="button" className="rv-ctl primary" disabled={amount<=0} onClick={()=>{remember(crypto.randomUUID());notify("");go("review");}}>Review funding</button>}
        {stage==="review"&&<button type="button" className="rv-ctl" onClick={()=>go("entry")}>Edit amount</button>}
        {(stage==="review"||stage==="unknown")&&<button type="button" className="rv-ctl primary" onClick={()=>void submit()}>{stage==="review"?"Confirm test transfer":"Retry same reference"}</button>}
        <button type="button" className="rv-ctl" disabled={stage==="sending"} onClick={()=>{notify("");dialog.current?.close();}}>Close</button>
      </div>
    </dialog>
  </>;
}
