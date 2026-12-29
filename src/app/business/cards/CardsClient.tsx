"use client";
import {scheduleRead} from "@/lib/scheduleRead";
import {CardDesk} from "@/components/CardDesk";
import { businessFetch } from "@/lib/business/scopedFetch";

import { useEffect, useState, useRef } from "react";
import { BusinessShell } from "@/components/BusinessShell";

interface BizCard {
  id: string;
  label: string | null;
  brand: string;
  last4: string;
  currency: string;
  status: string;
}

export function CardsClient() {
  const [businessName, setBusinessName] = useState<string | undefined>();
  const [cards, setCards] = useState<BizCard[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  async function refresh(card?: BizCard) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    let saved = false;
    try {
      if (card) {
        const res = await businessFetch(`/api/business/cards/${card.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ frozen: card.status !== "frozen" }),
        });
        if (res.status === 403) {
          setError("You don’t have permission to manage this card.");
          return;
        }
        if (!res.ok || (await res.json()).ok !== true) throw new Error();
        saved = true;
      }
      const response = await businessFetch("/api/business/cards");
      if (!response.ok) {
        if ([401,403].includes(response.status)) setCards(null);
        throw new Error();
      }
      const result = await response.json();
      if (!Array.isArray(result.cards)) throw new Error();
      setCards(result.cards);
    } catch {
      setError(saved ? "Card updated. Refresh to see its current status." : card
        ? "We couldn’t confirm this change. Refresh before trying again."
        : "We couldn’t load previous cards. Refresh to check their status.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  useEffect(()=>scheduleRead(()=>{
    void refresh();
    businessFetch("/api/business/me").then(r => r.ok ? r.json() : null)
      .then(d => setBusinessName(d?.business?.legal_name)).catch(() => {});
  }), []);

  return (
    <BusinessShell businessName={businessName}>
      <h1 className="mb-4 font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Expense cards</h1>
      <div className="rv-business-cards"><CardDesk company/></div>
      {error && <div role="alert" className="my-4 rounded-xl bg-amber-50 p-4 text-sm">{error} <button type="button" className="underline" disabled={busy} onClick={()=>void refresh()}>Refresh cards</button></div>}
      {busy && <p role="status">Checking previous cards…</p>}
      {!!cards?.length&&<h2 className="mb-3 font-semibold">Previous cards</h2>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(cards ?? []).map((c) => (
          <div key={c.id} className="rv-plastic rv-previous-card">
            <p className="text-xs text-white/60">{c.label ?? "Business card"}</p>
            <p className="mt-2 font-heading text-lg font-bold tracking-wider">
              •••• •••• •••• {/^\d{4}$/.test(c.last4)?c.last4:"••••"}
            </p>
            <div className="mt-3 flex items-center justify-between text-xs text-white/70">
              <span className="uppercase">{c.brand} · {c.currency}</span>
              <span className={`rounded-full px-2 py-0.5 font-semibold ${c.status === "frozen" ? "bg-red-500/20 text-red-100" : "bg-white/15"}`}>
                {c.status}
              </span>
            </div>
            <div className="mt-4 flex gap-2">
              {["active","frozen"].includes(c.status) && <button disabled={busy || !!error} onClick={() => void refresh(c)} className="flex-1 rounded-lg bg-white/15 py-2 text-xs font-semibold">
                {c.status === "frozen" ? "Unfreeze" : "Freeze"}
              </button>}
            </div>
          </div>
        ))}
      </div>
    </BusinessShell>
  );
}
