"use client";

import { Favourites } from "@/components/BillFavourites";
import { CheckPurchase, usePurchaseReceipt } from "@/components/usePurchaseReceipt";

import { useRef,useState } from "react";

import { PageHeader } from "@/components/PageHeader";
import { PinPad } from "@/components/PinPad";
import { CustomAmountField } from "@/components/CustomAmountField";

const PROVIDERS = ["IKEDC", "EKEDC", "AEDC", "PHED", "IBEDC"];
const AMOUNTS = [100000, 200000, 500000, 1000000];

function money(minor: number) {
  return `₦${(minor / 100).toLocaleString()}`;
}

export default function ElectricityPage() {
  const {send,loading,uncertain}=usePurchaseReceipt();

  const [provider, setProvider] = useState("");
  const [meter, setMeter] = useState("");
  const [meterType, setMeterType] = useState<"prepaid" | "postpaid">("prepaid");
  const [amount, setAmount] = useState<number | null>(null);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
    const [error, setError] = useState("");

  // Meter verification: confirm the registered customer before paying.
  const [verifying, setVerifying] = useState(false);
  const [customerName, setCustomerName] = useState<string | null>(null);

  const lookup=useRef(0);
  async function verifyMeter() {
    const ticket=++lookup.current;
    if (!provider) return setError("Select electricity provider first");
    if (!meter) return setError("Enter meter number");
    setVerifying(true);
    setError("");
    setCustomerName(null);
    try {
    const res = await fetch("/api/verify/meter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ disco: provider, meterNo: meter, meterType }),
    });
    const data = await res.json().catch(() => ({}));
    if(ticket!==lookup.current) return;
    if (!res.ok || !data.verified) {
      setError(data.error ?? "Could not verify this meter");
      return;
    }
    setCustomerName(data.customerName);
    } catch {if(ticket===lookup.current) setError("Meter lookup unavailable.");}
    finally {if(ticket===lookup.current) setVerifying(false);}
  }

  // Re-verification is required whenever the meter/provider changes.
  function resetVerification() {
    lookup.current++;setVerifying(false);
    setCustomerName(null);
  }

  function proceed() {
    if (!provider) return setError("Select electricity provider");
    if (!meter) return setError("Enter meter number");
    if (!customerName) return setError("Verify the meter number first");
    if (!amount) return setError("Select an amount");
    setError("");
    setShowPin(true);
  }

  async function submit(finalPin:string) {
    setPin("");
    setError("");
    await send({serviceType:"electricity",network:provider,phone:meter,amountMinor:amount,recipientExtra:{meterType},pin:finalPin},message=>{
      setError(message);
      setShowPin(false);
    });
  }

  if (uncertain) return <CheckPurchase/>;

  if (showPin) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="max-w-xs w-full">
          <h1 className="text-center text-lg font-bold text-indigo mb-2">Confirm Electricity Payment</h1>
          <p className="text-center text-sm text-indigo/60 mb-6">
            {provider} · {meterType} · {meter}<br/>{customerName} · {money(amount ?? 0)}
          </p>
          <PinPad value={pin} onChange={setPin} onComplete={submit} />
          {loading && <p className="text-center text-sm text-indigo/50 mt-4">Processing…</p>}
          {error && <p className="text-center text-sm text-red-600 mt-4">{error}</p>}
          <button
            onClick={() => {
              setShowPin(false);
              setPin("");
            }}
            className="mt-6 block mx-auto text-sm text-indigo/60 underline"
          >
            Cancel
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <PageHeader title="Electricity" backHref="/home" />
<Favourites kind="electricity" choose={item=>{setProvider(item.network.toUpperCase());setMeter(item.subscriber);setMeterType(item.meter||"prepaid");resetVerification();setAmount(null);setPin("");setError("");}}/>
      <div className="max-w-lg mx-auto px-5 py-6">
        <p className="text-sm text-indigo/60 mb-6">Pay electricity bills instantly from your raviion wallet.</p>

        <label className="mb-2 block text-sm font-semibold text-indigo">Provider</label>
        <div className="grid grid-cols-2 gap-3 mb-5">
          {PROVIDERS.map((item) => (
            <button
              key={item}
              onClick={() => { setProvider(item); resetVerification(); }}
              className={`rounded-xl py-3 font-semibold ${
                provider === item ? "bg-indigo text-white" : "bg-white border border-indigo/15 text-indigo"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 mb-5">
          {(["prepaid", "postpaid"] as const).map((t) => (
            <button
              key={t}
              onClick={() => { setMeterType(t); resetVerification(); }}
              className={`rounded-xl py-3 font-semibold capitalize ${
                meterType === t ? "bg-raviion-green/20 border border-raviion-green text-indigo" : "bg-white border border-indigo/15 text-indigo"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <label className="mb-2 block text-sm font-semibold text-indigo">Meter number</label>
        <div className="mb-2 flex gap-2">
          <input
            value={meter}
            onChange={(e) => { setMeter(e.target.value); resetVerification(); }}
            placeholder="Meter number"
            inputMode="numeric"
            className="flex-1 rounded-xl border border-indigo/20 px-4 py-3"
          />
          <button
            onClick={verifyMeter}
            disabled={verifying || !meter || !provider}
            className="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            {verifying ? "…" : "Verify"}
          </button>
        </div>
        {customerName ? (
          <div className="mb-6 flex items-center gap-2 rounded-xl bg-raviion-green/10 px-4 py-2.5 text-sm">
            <span className="text-raviion-green">✓</span>
            <span className="font-semibold text-indigo">{customerName}</span>
          </div>
        ) : (
          <p className="mb-6 text-xs text-indigo/50">Verify the meter to confirm the customer name before paying.</p>
        )}

        <label className="mb-2 block text-sm font-semibold text-indigo">Amount</label>
        <div className="grid grid-cols-2 gap-3">
          {AMOUNTS.map((item) => (
            <button
              key={item}
              onClick={() => setAmount(item)}
              className={`rounded-xl border py-3 font-semibold ${
                amount === item ? "border-raviion-green bg-raviion-green/10 text-indigo" : "border-indigo/20 text-indigo"
              }`}
            >
              {money(item)}
            </button>
          ))}
        </div>
        <CustomAmountField value={amount} onChange={setAmount} presets={AMOUNTS} minMinor={10000} />

        <button onClick={proceed} className="mt-8 w-full rounded-xl bg-indigo text-white py-3.5 font-semibold">
          Continue
        </button>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>
    </main>
  );
}
