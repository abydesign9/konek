"use client";
import {minor as parseAmount} from "@/lib/books/math";
import {scheduleRead} from "@/lib/scheduleRead";
import {RosterUpload} from "@/components/RosterUpload";
import { businessFetch } from "@/lib/business/scopedFetch";

import { postPayout } from "@/lib/payout/browserRequest";

import { useEffect, useState } from "react";
import { BusinessShell } from "@/components/BusinessShell";
import { BANKS } from "@/lib/payout/banks";

interface Vendor {
  id: string;
  name: string;
  bank_name: string;
  account_name: string;
  account_number_last4: string;
}

interface Transfer {
  id: string;
  amount_minor: string;
  currency: string;
  status: string;
  vendor_name: string;
  bank_name: string;
  account_number_last4: string;
  created_at: string;
}

function naira(minor: number | string) {
  return `₦${(Number(minor) / 100).toLocaleString()}`;
}

const STATUS_TONE: Record<string, string> = {
  delivered: "bg-raviion-green/10 text-raviion-green",
  pending_vendor: "bg-gold/15 text-gold",
  initiated: "bg-gold/15 text-gold",
  failed: "bg-red-50 text-red-600",
};

export function VendorsClient() {
  const [businessName, setBusinessName] = useState<string | undefined>();
  const [vendors, setVendors] = useState<Vendor[] | null>(null);
  const [transfers, setTransfers] = useState<Transfer[] | null>(null);

  const [query, setQuery] = useState("");
  const matches = vendors?.filter(v => [v.name,v.account_name,v.bank_name,v.account_number_last4]
    .some(value => value?.toLowerCase().includes(query.trim().toLowerCase())));
  const [showAddVendor, setShowAddVendor] = useState(false);
  const [name, setName] = useState("");
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [showSend, setShowSend] = useState<string | null>(null); // vendorId
  const [amount, setAmount] = useState("");
  const [review,setReview]=useState<{id:string;amount:number;last4:string;bank:string;name:string}|null>(null);
  const [sendBusy, setSendBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendMsg, setSendMsg] = useState<string | null>(null);

  const [failed,setFailed]=useState(false);
  function load() {
    setFailed(false);
    businessFetch("/api/business/me").then((r) => r.json()).then((d) => setBusinessName(d.business?.legal_name)).catch(()=>setFailed(true));
    businessFetch("/api/business/vendors").then((r) => r.json()).then(d=>{if(!Array.isArray(d.vendors))throw Error();setVendors(d.vendors);}).catch(()=>{setVendors(null);setFailed(true);});
    businessFetch("/api/business/vendors/transfers").then((r) => r.json()).then(d=>{if(!Array.isArray(d.transfers))throw Error();setTransfers(d.transfers);}).catch(()=>{setTransfers(null);setFailed(true);});
  }
  useEffect(() => scheduleRead(load), []);

  async function addVendor() {
    if (!name.trim()) return setAddError("Vendor name is required");
    if (!bankCode) return setAddError("Choose a bank");
    if (!/^\d{10}$/.test(accountNumber)) return setAddError("Enter a valid 10-digit account number");
    setAddError(null);
    setAddBusy(true);
    const res = await businessFetch("/api/business/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, bankCode, accountNumber }),
    }).catch(()=>null);
    if(!res){setAddBusy(false);setAddError("Could not confirm this beneficiary. Check saved vendors before retrying.");return;}
    const d = await res.json().catch(() => ({}));
    setAddBusy(false);
    if (!res.ok) {
      setAddError(d.error ?? "Could not add vendor");
      return;
    }
    setName("");
    setBankCode("");
    setAccountNumber("");
    setShowAddVendor(false);
    load();
  }

  async function sendTransfer(v:Vendor) {
    const vendorId=v.id,minor=parseAmount(amount);
    if(sendBusy||!review||review.id!==vendorId||review.amount!==minor||review.bank!==v.bank_name||review.last4!==v.account_number_last4||review.name!==v.account_name)return;
    if (!Number.isInteger(minor) || minor <= 0) return setSendError("Enter a valid amount");
    setSendError(null);
    setSendBusy(true);
    const reply = await postPayout("/api/business/vendors/transfers", vendorId, minor, { vendorId }).catch(() => null);
    setSendBusy(false);setReview(null);
    if (!reply) {
      setSendError("Transfer unconfirmed. Check transfer history before trying again.");
      return;
    }
    const { res, data: d } = reply;
    if (!res.ok) {
      setSendError(d.error ?? "Transfer failed");
      return;
    }
    setSendMsg(["returned","reversed"].includes(d.status) ? "Payment returned to your wallet." : d.status === "delivered" ? `Sent ${naira(minor)}.` : d.status === "pending"
      ? `Transfer processing. Please don’t send it again. Reference ${d.transferId}.`
      : "Transfer declined. Your funds have been released.");
    setAmount("");
    setShowSend(null);
    load();
  }

  return (
    <BusinessShell businessName={businessName}>
      <div className="mx-auto max-w-6xl">
      <h1 className="mb-1 font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Suppliers &amp; vendors</h1>
      {failed&&<div className="rv-surface my-4" role="alert">Some vendor records could not be loaded. <button className="rv-ctl" onClick={load}>Retry</button></div>}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Keep supplier contacts separate from bank beneficiaries. Check the payee before sending money.</p>
        <button
          onClick={() => setShowAddVendor((s) => !s)}
          className="shrink-0 rounded-xl bg-indigo px-4 py-2.5 text-sm font-semibold text-white"
        >
          {showAddVendor ? "Close form" : "+ Add beneficiary"}
        </button>
      </div>

      <RosterUpload vendor={(vendor,bank,number)=>{setShowAddVendor(true);setName(vendor);setBankCode(bank);setAccountNumber(number);setAddError(null)}}/>
      {showAddVendor && (
        <div className="raviion-card-shadow mb-5 rounded-2xl border border-border-soft bg-white p-4">
          <div className="grid gap-2 lg:grid-cols-3 [&>*]:min-w-0">
            <input aria-label="Vendor name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Vendor name" className="rounded-xl border border-border-soft px-3 py-2.5 text-sm" />
            <select aria-label="Beneficiary bank" value={bankCode} onChange={(e) => setBankCode(e.target.value)} className="rounded-xl border border-border-soft px-3 py-2.5 text-sm">
              <option value="">Choose bank…</option>
              {BANKS.map((b) => (
                <option key={b.code} value={b.code}>{b.name}</option>
              ))}
            </select>
            <input
              aria-label="Beneficiary account number" value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="Account number"
              inputMode="numeric"
              className="rounded-xl border border-border-soft px-3 py-2.5 text-sm"
            />
          </div>
          <button onClick={addVendor} disabled={addBusy} className="mt-3 rounded-xl bg-raviion-green px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {addBusy ? "Verifying…" : "Save vendor"}
          </button>
          {addError && <p className="mt-2 text-sm text-red-600">{addError}</p>}
        </div>
      )}

      {sendMsg && <p className="mb-4 rounded-xl bg-raviion-green/10 px-4 py-2.5 text-sm font-semibold text-raviion-green">{sendMsg}</p>}

      <div className="grid items-start gap-5 xl:grid-cols-[1.15fr_1fr]">
        <section className="min-w-0 rounded-2xl bg-white raviion-card-shadow">
          <h2 className="px-5 pt-5 font-bold text-indigo">Saved vendors {vendors && <span className="text-sm text-text-secondary">({vendors.length})</span>}</h2>
          <div className="p-4">
            <input type="search" aria-label="Find a vendor by name, bank or last four digits" placeholder="Name, bank or last 4" disabled={sendBusy}
              value={query} onChange={e => {setReview(null);setQuery(e.target.value); setShowSend(null); setAmount(""); setSendError(null);}}
              className="min-h-11 w-full rounded-xl border border-border-soft px-3 text-sm text-indigo" />
          </div>
          {vendors && vendors.length > 0 && matches?.length === 0 && <p role="status" className="p-5 text-sm text-text-secondary">No matching vendors.</p>}
      <div className="divide-y divide-border-soft border-t border-border-soft">
        {(matches ?? []).map((v) => (
          <div key={v.id} className="p-4">
            <div className="rv-person">
              <span aria-hidden="true">{v.name.split(/ +/).slice(0,2).map(s=>s[0]).join("").toUpperCase()}</span>
              <div className="min-w-0 break-words">
                <p className="text-sm font-semibold text-indigo">{v.name}</p>
                <p className="text-xs text-text-secondary">{v.account_name} · {v.bank_name} ••••{v.account_number_last4}</p>
              </div>
              <button
                disabled={sendBusy} onClick={() => { setReview(null);setAmount(""); setShowSend(showSend === v.id ? null : v.id); setSendError(null); }}
                className="shrink-0 rounded-lg bg-indigo/5 px-3 py-1.5 text-xs font-semibold text-indigo"
              >
                {showSend === v.id ? "Close" : "Pay"}
              </button>
            </div>
            {showSend === v.id && (
              review?.id===v.id?<section className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-indigo" aria-label="Review transfer">
                <h3 className="font-bold">Review transfer</h3>
                <p className="my-2 break-words">{review.name} · {review.bank} ••••{review.last4}</p>
                <strong className="text-xl">{naira(review.amount)}</strong>
                <p className="my-3">Test transfer from the business NGN wallet. No real money will move.</p>
                <div className="rv-actions">
                  <button type="button" className="rv-ctl" disabled={sendBusy} onClick={()=>setReview(null)}>Edit amount</button>
                  <button type="button" className="rv-ctl primary" disabled={sendBusy} onClick={()=>void sendTransfer(v)}>{sendBusy?"Submitting…":"Confirm test transfer"}</button>
                </div>
              </section>:<div className="mt-3 flex flex-wrap items-center gap-2">
                <input value={amount} aria-label="Transfer amount in naira" inputMode="decimal"
                  onChange={e=>{setAmount(e.target.value);setSendError(null);}}
                  placeholder="Amount (₦)" className="min-w-0 flex-1 rounded-xl border border-border-soft px-3 py-2 text-sm"/>
                <button type="button" className="rv-ctl primary" disabled={sendBusy} onClick={()=>{
                  const value=parseAmount(amount);
                  if(value<=0)return setSendError("Enter a positive amount with up to two decimal places.");
                  if(!v.account_name||!v.bank_name||!/^\d{4}$/.test(v.account_number_last4))return setSendError("Check this beneficiary before proceeding.");
                  setSendError(null);setSendMsg(null);
                  setReview({id:v.id,amount:value,last4:v.account_number_last4,bank:v.bank_name,name:v.account_name});
                }}>Review transfer</button>
              </div>
            )}
            {showSend === v.id && sendError && <p role="alert" className="mt-2 text-sm text-red-600">{sendError}</p>}
          </div>
        ))}
        {vendors !== null && vendors.length === 0 && (
          <p className="p-8 text-center text-sm text-text-secondary">No vendors saved yet.</p>
        )}
      </div>

        </section>
        <section className="min-w-0 rounded-2xl bg-white raviion-card-shadow">
          <h2 className="border-b border-border-soft p-5 font-bold text-indigo">Transfer history</h2>
      <div className="divide-y divide-border-soft">
        {(transfers ?? []).map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
            <div>
              <p className="text-sm font-semibold text-indigo">{t.vendor_name}</p>
              <p className="text-xs text-text-secondary">{t.bank_name} ••••{t.account_number_last4} · {new Date(t.created_at).toLocaleDateString()}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold tabular-nums text-indigo">{naira(t.amount_minor)}</p>
              <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[t.status] ?? ""}`}>{t.status.replaceAll("_"," ")}</span>
            </div>
            <details className="w-full text-sm text-indigo">
              <summary className="cursor-pointer">Transfer details</summary>
              <p className="mt-2 break-all">Reference · {t.id}</p>
              <p>{new Date(t.created_at).toLocaleString("en-GB")}</p>
              {["initiated","pending","pending_vendor"].includes(t.status)&&<p role="status">Confirmation pending. Do not send again. Use this reference to check progress.</p>}
            </details>
          </div>
        ))}
        {transfers !== null && transfers.length === 0 && (
          <p className="p-8 text-center text-sm text-text-secondary">No transfers yet.</p>
        )}
      </div>
        </section>
      </div>
      </div>
    </BusinessShell>
  );
}
