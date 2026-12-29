"use client";

import {scheduleRead} from "@/lib/scheduleRead";
import Link from "next/link";
import StoreStatus from "./StoreStatus";
import { redirectIfKycGate } from "@/lib/kyc/gateRedirect";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { PinPad } from "@/components/PinPad";

interface Product {
  id: string;
  name: string;
  country: string | null;
  region: string | null;
  operator: string | null;
  dataAmount: number; // GB, -1 = unlimited
  validity: number; // days
  networkType: string | null;
  currency: string;
  priceMinor: number;
  walletMinor: number;
  onPromo: boolean;
}

type TabType = "country" | "region" | "global";
const TABS: { key: TabType; label: string }[] = [
  { key: "country", label: "Local" },
  { key: "region", label: "Regional" },
  { key: "global", label: "Global" },
];

function price(minor: number, currency: string) {
  const v = minor / 100;
  const sym = currency === "USD" ? "$" : currency === "NGN" ? "₦" : "";
  return `${sym}${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function dataLabel(gb: number) {
  if (gb < 0) return "Unlimited";
  if (gb < 1) return `${Math.round(gb * 1000)}MB`;
  return `${gb}GB`;
}
function flagOf(cc: string | null) {
  if (!cc || cc.length !== 2) return "🌍";
  return String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export default function MarketplacePage() {
  const router = useRouter();
  const [state,setState]=useState<"paused"|"available"|"loading"|"error">("loading");
  const [tab, setTab] = useState<TabType>("country");
  const [products, setProducts] = useState<Product[] | null>(null);
  const [search, setSearch] = useState("");
  useEffect(()=>scheduleRead(()=>{setSearch(new URLSearchParams(location.search).get("destination")?.slice(0,90) ?? "")}),[]);
  const [previous,setPrevious]=useState<Product|null|undefined>();
  const [previousError,setPreviousError]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const plan=new URLSearchParams(location.search).get("plan");
    if(!plan)return;
    const controller=new AbortController();
    fetch("/api/marketplace/catalog?plan="+encodeURIComponent(plan),{cache:"no-store",signal:controller.signal})
      .then(async r=>{
        if(!r.ok)throw new Error();
        const d=await r.json();
        if(!controller.signal.aborted)setPrevious(d.products?.find((p:Product)=>p.id===plan)??null);
      }).catch(()=>{if(!controller.signal.aborted)setPreviousError(true);});
    return ()=>controller.abort();
  },[attempt]);
  const [selected, setSelected] = useState<Product | null>(null);

  // purchase flow
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [earlier,setEarlier]=useState<{txnId:string;canRepeat:boolean}|null>(null);
  const [repeatOf,setRepeatOf]=useState<string>();
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    let active=true;
    fetch(`/api/marketplace/catalog?type=${tab}`,{cache:"no-store"})
      .then(r=>{if (!r.ok) throw new Error();return r.json();})
      .then(d=>{if(active){setProducts(d.products??[]);setState(d.available===true?"available":"paused");}})
      .catch(()=>{if(active) setState("error");});
    return ()=>{active=false;};
  }, [tab]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (products ?? []).filter(
      (p) => !q || p.name.toLowerCase().includes(q) || (p.country ?? "").toLowerCase().includes(q) || (p.region ?? "").toLowerCase().includes(q)
    );
  }, [products, search]);

  async function buy(finalPin: string) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    const slot = "marketplace:" + selected.id;
    const reply = await (async () => {
      const idempotencyKey = sessionStorage.getItem(slot) || crypto.randomUUID();
      sessionStorage.setItem(slot,idempotencyKey);
      const { priceMinor,currency,operator,dataAmount,validity } = selected;
      const res = await fetch("/api/marketplace/purchase", {
        method: "POST", headers: { "Content-Type":"application/json" }, signal:AbortSignal.timeout(30000),
        body: JSON.stringify({ catalogProductId:selected.id,idempotencyKey,pin:finalPin,repeatOf,
          quote:{ priceMinor,currency,operator,dataAmount,validity,walletMinor:selected.walletMinor } }),
      });
      const data = await res.json();
      if (res.status===503 && data?.code==="programme_unavailable") return {res,data};
      if (!data || res.status >= 500 || (res.ok && (!data.txnId || !["delivered","failed","pending"].includes(data.status)))) return null;
      if (res.ok && data.status !== "pending" && sessionStorage.getItem(slot) === idempotencyKey) sessionStorage.removeItem(slot);
      return { res,data };
    })().catch(() => null);
    setBusy(false);
    if (!reply) {
      setPin("");
      setShowPin(false);
      setError("Order unconfirmed. Check your eSIMs before trying again.");
      return;
    }
    const { res,data } = reply;
    if(data.code==="existing_payment"){
      setPin("");setShowPin(false);setEarlier(data);return;
    }
    if (data.code==="programme_unavailable") {
      setPin(""); setShowPin(false); setState("paused"); return;
    }
    if (res.status === 428) {
      router.push(`/settings/pin?next=${encodeURIComponent("/marketplace")}`);
      return;
    }
    if (res.status === 403) {
      router.push("/kyc");
      return;
    }
    if (redirectIfKycGate(res, data)) return;
    if (!res.ok || data.status === "failed") {
      setError(data.error ?? "Order declined. Your funds have been released.");
      setPin("");
      setShowPin(false);
      return;
    }
    setDone(
      data.status === "delivered"
        ? "Your eSIM is ready. Find it in Connect, then eSIM."
        : `Your order is processing. Please don’t order again. Reference ${data.txnId}.`
    );
  }

  if(earlier) return <main className="mx-auto max-w-lg space-y-4 px-5 py-12 text-indigo">
    <h1 className="font-heading text-xl font-bold">Check your earlier eSIM order</h1>
    <p>{earlier.canRepeat?"A similar plan was delivered recently.":"Your order is still processing. Don’t order again."}</p>
    <a className="block rounded-xl bg-indigo p-4 text-center text-white" href={"/esim/"+earlier.txnId}>View original order</a>
    {earlier.canRepeat && <button className="min-h-12 underline" onClick={()=>{setRepeatOf(earlier.txnId);setEarlier(null);setShowPin(true);}}>Review a separate purchase</button>}
  </main>;
  if (done) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
        <div className="mb-3 text-4xl">📱</div>
        <h1 className="font-heading text-xl font-bold text-indigo">Order placed 🎉</h1>
        <p className="mt-1 max-w-xs text-sm text-indigo/60">{done}</p>
        <button onClick={() => router.push("/esim")} className="mt-6 rounded-xl bg-indigo px-5 py-3 text-sm font-semibold text-white">
          View my eSIMs
        </button>
      </main>
    );
  }

  if (showPin && selected) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-8">
        <div className="w-full max-w-xs">
          <h1 className="text-center font-heading text-lg font-bold text-indigo">
            Buy {selected.name}
          </h1>
          <p className="mb-8 mt-1 text-center text-sm text-indigo/60">
            {dataLabel(selected.dataAmount)} · {selected.validity} days · {selected.operator||"Network unconfirmed"}<br/>
            Wallet total <strong>{price(selected.walletMinor,"NGN")}</strong>
          </p>
          <p className="mb-5 text-sm leading-relaxed text-indigo/80">
            Simulation only. Use an unlocked eSIM-compatible phone. Test validity starts at issue.
            Calls and hotspot support are unconfirmed. Request cancellation before revealing setup details.
            Repayment requires supplier confirmation and finance approval.
          </p>
          <PinPad value={pin} onChange={setPin} onComplete={buy} />
          {busy && <p className="mt-4 text-center text-sm text-indigo/60">Processing…</p>}
          {error && <p className="mt-4 text-center text-sm text-red-600">{error}</p>}
          <button
            onClick={() => {
              setShowPin(false);
              setPin("");
            }}
            className="mx-auto mt-6 block text-sm text-indigo/60 underline"
          >
            Cancel
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background pb-28">
      <PageHeader title="Travel eSIMs" backHref="/connect" />
      <section className="rv-travel mx-auto max-w-lg"><strong className="text-xs text-lime-200">RAVIION TRAVEL</strong><h2 className="mt-4">Where are you heading?</h2><p>Compare travel data, validity and coverage. Check your phone supports eSIM before choosing a plan.</p><Link href="/esim">My eSIMs →</Link></section>

      <div className="mx-auto max-w-lg px-5 py-4">
        <StoreStatus state={state}/>
        <a className="block py-3 text-sm underline" href="/wallet/recovery">Find a previous payment</a>
        {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
        {state==="available" && <>

        {previousError && <p role="alert">We couldn’t check your previous plan. <button className="underline" onClick={()=>{setPreviousError(false);retry(n=>n+1);}}>Retry</button></p>}
        {previous===null && <p className="mb-4 rounded-xl bg-amber-50 p-4">Your previous plan is unavailable. Check the alternatives below before choosing a new plan.</p>}
        {previous && <section className="mb-4 rounded-2xl border border-indigo/15 bg-white p-4">
          <h2 className="font-semibold">Your previous plan</h2>
          <p>{previous.name} · {dataLabel(previous.dataAmount)} · {previous.validity} days</p>
          <p>Current price · {price(previous.walletMinor,"NGN")}</p>
          <p className="my-2 text-sm">This is a separate purchase. Your existing eSIM stays unchanged.</p>
          <button className="rounded-xl bg-indigo px-4 py-3 text-white" onClick={()=>{setRepeatOf(undefined);setSelected(previous);setError(null);setShowPin(true);}}>Review this plan</button>
        </section>}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search a country or region…"
          className="mb-4 w-full rounded-xl border border-indigo/15 bg-white px-4 py-3 text-sm"
        />

        <div className="raviion-scrollbar-none mb-5 flex gap-2 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => {if(t.key!==tab){setProducts(null);setState("loading");setTab(t.key);}}}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${
                tab === t.key ? "bg-indigo text-white" : "border border-indigo/15 bg-white text-indigo"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {products === null && (
          <div className="animate-pulse space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 rounded-2xl bg-indigo/5" />
            ))}
          </div>
        )}

        {products !== null && visible.length === 0 && (
          <div className="rounded-3xl border border-indigo/10 bg-white p-8 text-center">
            <div className="mb-3 text-4xl">🔍</div>
            <p className="font-semibold text-indigo">No plans here yet</p>
            <p className="mt-1 text-sm text-indigo/55">Try another tab or search.</p>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {visible.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setRepeatOf(undefined);setSelected(p);
                setError(null);
                setShowPin(true);
              }}
              className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-left raviion-card-shadow raviion-tile"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo/5 text-xl">
                {flagOf(p.country)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-indigo">{p.name}</span>
                <span className="block truncate text-xs text-indigo/55">
                  {dataLabel(p.dataAmount)} · {p.validity} days{p.networkType ? ` · ${p.networkType}` : ""}
                </span>
              </span>
              <span className="shrink-0 text-right">
                {p.onPromo && <span className="mb-0.5 block text-[10px] font-bold uppercase text-raviion-green">Promo</span>}
                <span className="block text-sm font-bold text-indigo">{price(p.priceMinor, p.currency)}</span>
              </span>
            </button>
          ))}
        </div>
        </>}
      </div>
    </main>
  );
}
