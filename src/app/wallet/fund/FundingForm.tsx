"use client";
import {FeaturePreview} from "@/components/ComingSoon";
import { parseNaira } from "@/lib/wallet/parseNaira";
import { NgnQuote } from "@/components/NgnCards";

import { redirectIfKycGate } from "@/lib/kyc/gateRedirect";

import { useEffect, useState } from "react";
import Link from "next/link";
import {Orb} from "@/components/V7Panels";
import BalanceVisibility from "@/components/BalanceVisibility";
import {Demo} from "@/components/Demo";
import { PageHeader } from "@/components/PageHeader";

const PRESETS_MINOR = [100000, 500000, 1000000];

function formatNaira(minor: number) {
  return `₦${(minor / 100).toLocaleString()}`;
}

export default function FundWalletPage({enabled,name,balance}:{enabled:boolean;name:string;balance:number|null}) {
  const [amountMinor, setAmountMinor] = useState<number | null>(null);
  const [customNaira, setCustomNaira] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingKyc, setCheckingKyc] = useState(true);
  const [kycAllowed, setKycAllowed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected =
    amountMinor ??
    parseNaira(customNaira);


  useEffect(() => {
    async function checkKyc() {
      try {
        const res = await fetch("/api/verification/status");

        const data = await res.json();

        setKycAllowed(
          data.bvnVerified === true ||
          data.ninVerified === true ||
          data.tier >= 1
        );

      } catch {
        setKycAllowed(false);
      } finally {
        setCheckingKyc(false);
      }
    }

    checkKyc();
  }, []);



  async function fundWallet() {
    if (!enabled) return;
    if (!selected || !Number.isInteger(selected) || selected < 10000) {
      setError("Enter at least ₦100");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const slot="ngn-fund:"+selected;
      const idempotencyKey=sessionStorage.getItem(slot)||crypto.randomUUID();
      sessionStorage.setItem(slot,idempotencyKey);
      const res=await fetch("/api/wallet/fund",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({amountMinor:selected,idempotencyKey}),signal:AbortSignal.timeout(30000),
      });
      const data=await res.json();
      if (!res.ok) {
        if (res.status<500) sessionStorage.removeItem(slot);
        setLoading(false);
        if (redirectIfKycGate(res,data)) return;
        setError(data.error??"Check NGN activity.");
        return;
      }
      if (![ "/wallet/fund/mock-checkout?reference="+data.txnId, "/wallet/fund/success?reference="+data.txnId ].includes(data.authorizationUrl)) throw new Error();
      sessionStorage.removeItem(slot);
      window.location.href=data.authorizationUrl;
    } catch {
      setLoading(false);
      setError("Checkout unconfirmed. Check NGN activity before trying again.");
    }
  }



  if (checkingKyc) {
    return (
      <main className="min-h-screen bg-background">
        <PageHeader title="Add money" backHref="/home" />

        <div className="p-6 text-center text-indigo/60">
          Checking verification status...
        </div>
      </main>
    );
  }



  if (!kycAllowed) {
    return (
      <main className="min-h-screen bg-background">

        <PageHeader title="Add money" backHref="/home" />


        <div className="max-w-lg mx-auto px-5 py-8">

          <div className="rounded-2xl border border-gold/30 bg-gold/10 p-5">

            <h2 className="font-heading font-bold text-indigo mb-2">
              Verify your account first
            </h2>


            <p className="text-sm text-indigo/70 mb-5">
              You need BVN or NIN verification before you can fund your wallet.
            </p>


            <Link
              href="/kyc"
              className="inline-block rounded-xl bg-indigo px-5 py-3 text-sm font-semibold text-white"
            >
              Complete verification
            </Link>

          </div>

        </div>

      </main>
    );
  }



  return (
    <main className="min-h-screen bg-background">

      <PageHeader title="Add money" backHref="/home" />


      <div className="mx-auto max-w-lg px-4 py-4 sm:px-6">


        <section className="rv-balance v7-hero mb-4"><Orb/>
          <div className="text-xs">Destination wallet</div>
          <h2 className="break-words text-lg">Naira · {name}</h2>
          {balance!==null&&<strong className="text-2xl"><BalanceVisibility amount={formatNaira(balance)}/></strong>}
        </section>
        <section className="rv-panel">
        <label className="block text-sm font-semibold" htmlFor="amount">Amount to add (₦)</label>
        <input id="amount" type="number" inputMode="decimal" min={100} step="0.01" value={customNaira}
          onChange={e=>{setCustomNaira(e.target.value);setAmountMinor(null)}}
          placeholder="Enter your own amount" className="my-3 w-full rounded-xl border border-indigo/20 px-4 py-3 text-base"/>
        <div className="grid grid-cols-3 gap-2 mb-4 text-xs">
          {PRESETS_MINOR.map((minor) => (

            <button
              key={minor}
              onClick={() => {
                setAmountMinor(minor);
                setCustomNaira("");
              }}

              className={`rounded-xl border py-4 font-semibold transition-colors ${
                amountMinor === minor
                  ? "border-raviion-green bg-raviion-green/10 text-indigo"
                  : "border-indigo/20 text-indigo hover:bg-indigo/5"
              }`}
            >

              {formatNaira(minor)}

            </button>

          ))}

        </div>



        <p className="mb-3 text-xs">Minimum ₦100 · Verified identity required</p>
        <dl className="mb-4 grid grid-cols-2 gap-3 text-sm">
          <dt>Method</dt><dd className="text-right font-semibold">Hosted checkout</dd>
          <dt>Provider</dt><dd className="text-right font-semibold">{enabled?"Test only":"Coming soon"}</dd>
          <dt>Currency</dt><dd className="text-right font-semibold">NGN</dd>
        </dl>
        <p className="mb-4 rounded-xl bg-indigo/5 p-3 text-sm">{enabled?"Test deposits only.":"Wallet funding is coming soon."} Check fees and the amount credited before confirming.</p>
        {selected!==null&&selected>0&&selected<10000&&<p role="status" className="text-sm text-red-700">Minimum deposit is ₦100.</p>}
        {!!selected&&selected>=10000&&(enabled?<NgnQuote amount={selected}/>:<section className="rv-panel">
          <h2>Deposit preview</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <dt>Destination</dt><dd className="text-right">Personal NGN wallet</dd>
            <dt>Amount</dt><dd className="break-all text-right font-bold">{formatNaira(selected)}</dd>
            <dt>Fee and settlement</dt><dd className="text-right">Unavailable</dd>
          </dl>
          <p className="mt-4 text-sm">No deposit has been started. For an earlier transfer, check its status before trying again.</p>
        </section>)}

        <button
          onClick={fundWallet}

          disabled={!enabled || loading || !selected || selected<10000}

          className="w-full rounded-xl bg-indigo text-white py-3.5 font-semibold disabled:opacity-50"

        >

          {!enabled ? "Coming soon" : loading
            ? "Redirecting…"
            : selected
            ? `Fund with ${formatNaira(selected)}`
            : "Fund wallet"}

        </button>



        {error && (
          <p className="mt-4 text-sm text-red-600">
            {error}
          </p>
        )}


        </section>
        {!enabled&&!!selected&&selected>=10000&&<Demo path="/wallet/fund" initialAmount={selected}/>}
        {!enabled&&<FeaturePreview kind="deposit"/>}
        <Link className="block py-4 text-center text-sm font-semibold text-indigo" href="/wallet/activity">Find a payment</Link>
      </div>

    </main>
  );
}
