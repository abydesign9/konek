"use client";

import { Favourites } from "@/components/BillFavourites";
import { CheckPurchase, usePurchaseReceipt } from "@/components/usePurchaseReceipt";

import {PreviewOnly} from "@/components/PurchasePreview";
import { useContext,useState } from "react";

import { PageHeader } from "@/components/PageHeader";
import { PinPad } from "@/components/PinPad";
import { CustomAmountField } from "@/components/CustomAmountField";

const NETWORKS = ["MTN", "Airtel", "Glo", "9mobile"];
const AMOUNTS = [50000, 100000, 250000];

function naira(minor: number) {
  return `₦${(minor / 100).toLocaleString()}`;
}

export default function AirtimePage() {
  const {send,loading,uncertain,previous,repeat}=usePurchaseReceipt();

  const preview=useContext(PreviewOnly);
  const [network, setNetwork] = useState("");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState<number | null>(null);
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState("");
    const [error, setError] = useState("");

  function continuePurchase() {
    if (!network) return setError("Select a network");
    if (!/^0\d{10}$/.test(phone)) return setError("Enter a valid phone number");
    if (!amount || amount < 10000) return setError("Minimum amount is ₦100");
    if(!preview&&amount%100!==0)return setError("Enter a whole naira amount.");
    setError("");
    setShowPin(true);
  }

  async function submit(finalPin:string) {
    setPin("");
    setError("");
    await send({serviceType:"airtime",provider:"vtpass",network,phone,amountMinor:amount,pin:finalPin},message=>{
      setError(message);
      setShowPin(false);
    });
  }

  if (uncertain) return <CheckPurchase previous={previous} repeat={repeat}/>;

  if (showPin) {
    return (
      <main className="min-h-screen bg-background px-6 py-8 flex items-center justify-center">
        <div className="w-full max-w-sm rounded-2xl bg-white px-4 py-6 raviion-card-shadow">
          <h1 className="text-lg font-bold text-indigo text-center mb-2">Confirm Airtime</h1>
          <p className="text-sm text-indigo/60 text-center mb-6">
            {network} · {phone} · {naira(amount ?? 0)}
          </p>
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
      <PageHeader title="Airtime" backHref="/home" />
      <h2 className="mx-auto max-w-lg px-4 pt-2 text-2xl">Top up a phone</h2>
      <div className="mx-auto mb-4 mt-4 w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-4 raviion-card-shadow sm:p-6">
        <label htmlFor="network" className="mb-2 block text-sm font-semibold">Network</label>
        <select id="network" className="mb-5 w-full rounded-xl border border-indigo/20 px-3 py-3" value={network} onChange={e=>setNetwork(e.target.value)}>
          <option value="">Select a network</option>
          {NETWORKS.map(item=><option key={item}>{item}</option>)}
        </select>
        <label htmlFor="subscriber" className="mb-2 block text-sm font-semibold text-indigo">Recipient phone</label>
        <input id="subscriber"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone number"
          inputMode="numeric"
          className="w-full rounded-xl border border-indigo/20 px-4 py-3 mb-6"
        />

        <label className="mb-2 block text-sm font-semibold text-indigo">Amount (NGN)</label>
        <CustomAmountField value={amount} onChange={setAmount} presets={AMOUNTS} minMinor={10000} />
        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
          {AMOUNTS.map((item) => (
            <button
              key={item}
              onClick={() => setAmount(item)}
              className={`rounded-xl border py-3 font-semibold ${
                amount === item ? "border-raviion-green bg-raviion-green/10 text-indigo" : "border-indigo/20 text-indigo"
              }`}
            >
              {naira(item)}
            </button>
          ))}
        </div>
        <button
          onClick={continuePurchase}
          className="mt-6 min-h-12 w-full rounded-xl bg-indigo text-white py-3.5 font-semibold"
        >
          Review purchase
        </button>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>
<Favourites kind="airtime" choose={item=>{setNetwork(NETWORKS.find(n=>n.toLowerCase()===item.network.toLowerCase())||"");setPhone(item.subscriber);setAmount(null);setPin("");setError("");}}/>
    </main>
  );
}
