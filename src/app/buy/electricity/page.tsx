"use client";

import {BillSummary,type Check} from "@/components/RecoveryCards";
import {BillLookup} from "@/components/BillLookup";
import { Favourites } from "@/components/BillFavourites";
import { CheckPurchase, usePurchaseReceipt } from "@/components/usePurchaseReceipt";

import { useState } from "react";

import { PageHeader } from "@/components/PageHeader";
import { PinPad } from "@/components/PinPad";
import { CustomAmountField } from "@/components/CustomAmountField";

const PROVIDERS = ["IKEDC", "EKEDC", "AEDC", "PHED", "IBEDC"];
const AMOUNTS = [100000, 200000, 500000, 1000000];

export default function ElectricityPage() {
  const {send,loading,uncertain,previous,repeat}=usePurchaseReceipt();

  const [provider, setProvider] = useState("");
  const [meter, setMeter] = useState("");
  const [meterType, setMeterType] = useState<"prepaid" | "postpaid">("prepaid");
  const [amount, setAmount] = useState<number | null>(null);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
    const [error, setError] = useState("");

  const [check,setCheck]=useState<Check|null>(null);
  function resetVerification(){setCheck(null);setError("");}
  const lookup={serviceType:"electricity",network:provider,phone:meter.trim(),meterType,amountMinor:amount};

  async function submit(finalPin:string) {
    setPin("");
    setError("");
    await send({checkId:check?.checkId,serviceType:"electricity",network:provider,phone:meter,amountMinor:amount,recipientExtra:{meterType},pin:finalPin},message=>{
      setError(message);
      setShowPin(false);
    });
  }

  if (uncertain) return <CheckPurchase previous={previous} repeat={repeat}/>;

  if(showPin && check){
    return (
      <main className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="w-full max-w-sm rounded-2xl bg-white px-4 py-6 raviion-card-shadow">
          <h1 className="text-center text-lg font-bold text-indigo mb-2">Confirm Electricity Payment</h1>
          <p className="text-center text-sm text-indigo/60 mb-6">
            {provider} · {meterType} · {meter}
          </p>
          <div className="mb-4"><BillSummary check={check}/></div>
    <PinPad demoAmount={amount} value={pin} onChange={setPin} onComplete={submit} />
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
<h2 className="mx-auto max-w-lg px-4 pt-2 text-2xl">Pay for power</h2>
      <div className="mx-auto mb-28 mt-4 w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-4 raviion-card-shadow sm:p-6">
        <p className="text-sm text-indigo/60 mb-6">Pay electricity bills instantly from your raviion wallet.</p>

        <label className="mb-2 block text-sm font-semibold text-indigo">Provider</label>
        <div className="grid grid-cols-2 gap-2 mb-5">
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

        <div className="grid grid-cols-2 gap-2 mb-5">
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
            className="w-full min-w-0 rounded-xl border border-indigo/20 px-4 py-3"
          />
        </div>
        <label className="mb-2 block text-sm font-semibold text-indigo">Amount</label>
        <div className="grid grid-cols-2 gap-2">
          {AMOUNTS.map((item) => (
            <button
              key={item}
              onClick={() => setAmount(item)}
              className={`rounded-xl border py-3 font-semibold ${
                amount === item ? "border-raviion-green bg-raviion-green/10 text-indigo" : "border-indigo/20 text-indigo"
              }`}
            >
              {"₦"+(item/100).toLocaleString()}
            </button>
          ))}
        </div>
        <CustomAmountField value={amount} onChange={setAmount} presets={AMOUNTS} minMinor={10000} />

        <BillLookup key={JSON.stringify(lookup)} input={lookup} confirmed={result=>{setCheck(result);setError("");setShowPin(true);}}/>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>
    <Favourites kind="electricity" choose={item=>{setProvider(item.network.toUpperCase());setMeter(item.subscriber);setMeterType(item.meter||"prepaid");resetVerification();setAmount(null);setPin("");setError("");}}/>
</main>
  );
}
