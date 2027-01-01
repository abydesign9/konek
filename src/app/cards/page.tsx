"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import BalanceVisibility from "@/components/BalanceVisibility";
import {walletAmount} from "@/lib/wallet/amount";
import {CardDesk} from "@/components/CardDesk";
import {V7Icon} from "@/components/V7Icon";
import { PageHeader } from "@/components/PageHeader";

interface Card {
  id: string;
  brand: string;
  last4: string;
  status: string;
  currency: string;
}
interface CardResponse {
  cards: Card[];
  balanceMinor: number | null;
}

// Owned-cards home: shows the customer's cards only (tap one to open its
// details/settings), plus an entry point to the card catalogue. The fee
// schedule and description live on each product's detail page, not here.
export default function CardsPage() {
  const [data, setData] = useState<CardResponse | null>(null);

  const [unavailable,setUnavailable] = useState(false);
  useEffect(() => {
    fetch("/api/cards/me")
      .then((r) => {if(!r.ok) throw new Error(); return r.json();})
      .then(setData)
      .catch(() => setUnavailable(true));
  }, []);

  const cards = data?.cards ?? [];

  return (
    <main className="min-h-screen bg-background pb-28">
      <PageHeader
        title="My cards"
        backHref="/home"
        right={
          <Link href="/cards/new" aria-label="New card" className="v7-open"><V7Icon name="plus"/>
          </Link>
        }
      />

      <div className="mx-auto max-w-lg px-4 py-4">
        <CardDesk/>
        {cards.length>0&&<h2 className="mb-3 mt-5 text-base font-bold text-indigo">Previous cards</h2>}
        {cards.length>0&&(
          <div className="flex flex-col gap-4">
            {cards.map((c) => (
              <Link
                key={c.id}
                href={`/cards/${c.id}`}
                className={`block overflow-hidden rounded-2xl p-5 text-white transition-transform active:scale-[0.99] ${
                  c.currency === "NGN" ? "bg-gradient-to-br from-indigo to-blue-600" : "bg-gradient-to-br from-slate-900 to-indigo"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-heading text-lg font-bold">Raviion</span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase">{c.currency}</span>
                </div>
                <p className="mt-8 break-words text-base font-semibold tracking-wider sm:text-lg">•••• •••• •••• {c.last4}</p>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-white/70">
                  <span className="uppercase">{c.brand}</span>
                  <span className="capitalize">{c.status}</span>
                </div>
              </Link>
            ))}

            <Link
              href="/cards/new"
              className="rounded-2xl border border-dashed border-indigo/30 py-4 text-center text-sm font-semibold text-indigo"
            >
              + Get another card
            </Link>
          </div>
        )}

        {data && cards.length > 0 && (
          <p className="mt-4 text-center text-xs text-indigo/45">
            Tap a card to view details, freeze, or set limits.
          </p>
        )}

        {unavailable && <p role="status">Previous cards could not be loaded. Refresh to check your cards.</p>}
        {data && data.balanceMinor !== null && (
          <p className="mt-2 flex items-center justify-center gap-2 text-sm text-indigo">
            USD wallet <BalanceVisibility amount={walletAmount(data.balanceMinor,"USD")}/>
          </p>
        )}
      </div>
    </main>
  );
}
