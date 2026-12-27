"use client";

import {FeaturePreview} from "@/components/ComingSoon";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";

interface CardProduct {
  id: string;
  name: string;
  currency: string;
  formFactor: "virtual" | "physical";
  brand: string;
  description: string | null;
}

// Card catalogue, styled like the reference: Global vs Domestic tabs, each card
// type a tappable row that opens its detail page. Global = foreign-currency
// cards (USD/EUR/GBP); Domestic = local NGN cards.
export default function NewCardPage() {
  const [state,setState]=useState<"loading"|"ready"|"error">("loading");
  const [products, setProducts] = useState<CardProduct[]>([]);
  const [tab, setTab] = useState<"global" | "domestic">("global");

  useEffect(() => {
    fetch("/api/cards/products")
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then(d=>{if(!Array.isArray(d.products))throw Error();setProducts(d.products);setState("ready")})
      .catch(()=>setState("error"));
  }, []);

  const shown = useMemo(
    () => products.filter((p) => (tab === "domestic" ? p.currency === "NGN" : p.currency !== "NGN")),
    [products, tab]
  );

  return (
    <main className="min-h-screen bg-background pb-28">
      <PageHeader title="Choose a card" backHref="/cards" />

      <div className="mx-auto max-w-lg px-4 py-4 sm:px-6">
        <div className="mb-6 flex gap-2">
          {(["global", "domestic"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-full px-5 py-2 text-sm font-semibold capitalize ${
                tab === t ? "bg-indigo text-white" : "border border-indigo/15 bg-white text-indigo"
              }`}
            >
              {t === "global" ? "Global" : "Domestic"}
            </button>
          ))}
        </div>

        {state==="loading"?<p role="status">Loading cards…</p>:state==="error"?<p role="alert">Couldn’t load cards. <button className="underline" onClick={()=>location.reload()}>Try again</button></p>:shown.length === 0 ? (
          <div className="rounded-3xl border border-indigo/10 bg-white p-8 text-center">
            <div className="mx-auto mb-6 h-24 w-40 rounded-2xl bg-gradient-to-br from-indigo to-[#6459ea] p-4 text-left font-heading font-bold text-white">raviion</div>
            <p className="font-semibold text-indigo">{tab==="global"?"Global":"Domestic"} cards · Coming soon</p>
            <p className="mt-1 text-sm text-indigo/55">Explore how card setup will work.</p>
            <FeaturePreview kind="issue" open soon={false}/>
            <Link className="v7-custom" href="/cards">My cards</Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {shown.map((p) => (
              <Link
                key={p.id}
                href={`/cards/new/${p.id}`}
                className="flex items-center gap-3 rounded-2xl bg-white px-4 py-4 raviion-card-shadow raviion-tile"
              >
                <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg bg-indigo/10 text-lg">
                  {p.formFactor === "physical" ? "💳" : "📲"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-indigo">{p.name}</span>
                  <span className="block text-xs text-indigo/55">
                    {p.description ?? `${p.currency} ${p.formFactor} card`}
                  </span>
                </span>
                <span className="shrink-0 text-indigo/30">›</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
