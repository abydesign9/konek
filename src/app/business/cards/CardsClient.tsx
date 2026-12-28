"use client";
import {CardDesk} from "@/components/CardDesk";
import { businessFetch } from "@/lib/business/scopedFetch";

import { useEffect, useState } from "react";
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
  function load() {
    businessFetch("/api/business/me").then((r) => r.json()).then((d) => setBusinessName(d.business?.legal_name));
    businessFetch("/api/business/cards").then((r) => r.json()).then((d) => setCards(d.cards ?? []));
  }
  useEffect(load, []);

  async function toggleFreeze(card: BizCard) {
    await businessFetch(`/api/business/cards/${card.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frozen: card.status !== "frozen" }),
    });
    load();
  }

  return (
    <BusinessShell businessName={businessName}>
      <h1 className="mb-4 font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Expense cards</h1>
      <div className="rv-business-cards"><CardDesk company/></div>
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
              <button onClick={() => toggleFreeze(c)} className="flex-1 rounded-lg bg-white/15 py-2 text-xs font-semibold">
                {c.status === "frozen" ? "Unfreeze" : "Freeze"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </BusinessShell>
  );
}
