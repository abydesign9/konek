"use client";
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

  async function sendTransfer(vendorId: string) {
    const minor = Math.round(Number(amount) * 100);
    if (!Number.isInteger(minor) || minor <= 0) return setSendError("Enter a valid amount");
    setSendError(null);
    setSendBusy(true);
    const reply = await postPayout("/api/business/vendors/transfers", vendorId, minor, { vendorId }).catch(() => null);
    setSendBusy(false);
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
          <div className="grid gap-2 sm:grid-cols-3">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Vendor name" className="rounded-xl border border-border-soft px-3 py-2.5 text-sm" />
            <select value={bankCode} onChange={(e) => setBankCode(e.target.value)} className="rounded-xl border border-border-soft px-3 py-2.5 text-sm">
              <option value="">Choose bank…</option>
              {BANKS.map((b) => (
                <option key={b.code} value={b.code}>{b.name}</option>
              ))}
            </select>
            <input
              value={accountNumber}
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
              value={query} onChange={e => {setQuery(e.target.value); setShowSend(null); setAmount(""); setSendError(null);}}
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
                disabled={sendBusy} onClick={() => { setAmount(""); setShowSend(showSend === v.id ? null : v.id); setSendError(null); }}
                className="shrink-0 rounded-lg bg-indigo/5 px-3 py-1.5 text-xs font-semibold text-indigo"
              >
                {showSend === v.id ? "Close" : "Pay"}
              </button>
            </div>
            {showSend === v.id && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={amount}
                  inputMode="decimal"
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                  placeholder="Amount (₦)"
                  className="min-w-0 flex-1 rounded-xl border border-border-soft px-3 py-2 text-sm"
                />
                <button onClick={() => sendTransfer(v.id)} disabled={sendBusy} className="rounded-xl bg-raviion-green px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {sendBusy ? "Sending…" : "Send"}
                </button>
              </div>
            )}
            {showSend === v.id && sendError && <p className="mt-2 text-sm text-red-600">{sendError}</p>}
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
              <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[t.status] ?? ""}`}>{t.status}</span>
            </div>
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
