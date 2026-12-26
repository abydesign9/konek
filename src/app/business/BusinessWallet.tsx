"use client";
import { businessFetch } from "@/lib/business/scopedFetch";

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
export function BusinessWallet({children}: {children?: React.ReactNode}) {
  const [balances, setBalances] = useState<Balance[] | null>(null);
  const [hidden, setHidden] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [funding, setFunding] = useState(false);
  const [currency, setCurrency] = useState<Balance["currency"]>("NGN");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load() {
    businessFetch("/api/business/accounts")
      .then((r) => r.json())
      .then((d) => {
        setBalances(d.balances ?? []);
        setIsOwner(!!d.isOwner);
      })
      .catch(() => setBalances([]));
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

  return (
    <section className="mt-4">
      <div className="raviion-hero rounded-2xl px-4 pb-4 pt-2 text-white sm:px-6 sm:pb-6">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-1">
          <button type="button" aria-label={hidden ? "Show business balances" : "Hide business balances"}
            onClick={() => setHidden(value => !value)} className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            Business accounts <BalanceEye hidden={hidden} />
          </button>
          {isOwner && !funding && (
            <button onClick={() => { setFunding(true); setMsg(null); setError(null); }}
              className="my-1 min-h-11 rounded-xl bg-white px-3 text-xs font-bold text-indigo">
              + Add funds
            </button>
          )}
        </div>
        <div className="relative z-10 mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
          {(balances ?? []).map(b => (
            <div key={b.currency} className="min-w-0 rounded-xl bg-white/10 p-3">
              <p className="text-xs font-medium text-white/85"><span aria-hidden>{FLAG[b.currency]}</span> {b.currency}</p>
              <p className="mt-2 break-all text-base font-bold tracking-tight sm:text-xl">{hidden ? "••••••" : fmt(b.minor,b.currency)}</p>
            </div>
          ))}
          {balances === null && <p role="status" className="col-span-full py-4 text-sm">Loading balances…</p>}
          {balances?.length === 0 && <p role="status" className="col-span-full py-4 text-sm">No balances to display.</p>}
        </div>
      </div>

      {msg && <p className="mt-3 rounded-xl bg-raviion-green/10 px-4 py-2.5 text-sm font-semibold text-raviion-green">{msg}</p>}

      {funding && (
        <div className="raviion-card-shadow mt-3 rounded-2xl border border-indigo/10 bg-white p-4">
          <p className="mb-2 text-sm font-semibold text-indigo">Move money from your personal wallet</p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Balance["currency"])}
              aria-label="Currency" className="rounded-xl border border-indigo/15 px-3 py-2.5 text-sm"
            >
              {(["NGN", "USD", "GBP", "EUR"] as const).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              value={amount}
              inputMode="decimal"
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
              aria-label="Amount" placeholder="Amount"
              className="min-w-0 flex-1 rounded-xl border border-indigo/15 px-4 py-2.5 text-sm"
            />
            <button
              onClick={submitFund}
              disabled={busy || !amount}
              className="rounded-xl bg-indigo px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Adding…" : "Add"}
            </button>
            <button onClick={() => setFunding(false)} className="px-2 py-2.5 text-sm text-indigo/60">Cancel</button>
          </div>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <p className="mt-2 text-xs text-indigo/45">
            Comes out of your personal Raviion wallet.
          </p>
        </div>
      )}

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
    <div className="mt-4 min-w-0 xl:mt-0 xl:rounded-2xl xl:bg-white xl:p-5 xl:shadow-sm">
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
              <p className="mt-0.5 font-heading text-base font-bold tabular-nums text-indigo">{a.account_number}</p>
            </div>
            <span className="rounded-full bg-raviion-green/10 px-2.5 py-1 text-[11px] font-semibold text-raviion-green">{a.status}</span>
          </div>
        ))}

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
