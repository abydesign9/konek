"use client";

import {FeaturePreview} from "@/components/ComingSoon";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {CardDesk} from "@/components/CardDesk";
import Link from "next/link";

interface CardProduct {
  id: string;
  name: string;
  currency: string;
  formFactor: "virtual" | "physical";
  brand: string;
  description: string | null;
  creationFeeMinor: number;
  authorizationFeeMinor: number;
  fundingFeePct: number;
  fundingFeeMinMinor: number;
  fundingFeeMaxMinor: number | null;
  declineFeeMinor: number;
  disputeFeeMinor: number;
  intlFeePct: number;
  intlFeeFixedMinor: number;
}

function sym(ccy: string) {
  return ccy === "USD" ? "$" : ccy === "NGN" ? "₦" : ccy === "GBP" ? "£" : ccy === "EUR" ? "€" : "";
}
function fx(minor: number, ccy: string) {
  return `${sym(ccy)}${(minor / 100).toLocaleString(undefined, { minimumFractionDigits: minor % 100 ? 2 : 0 })}`;
}

export default function CardProductDetailPage() {
  const { id } = useParams<{ id: string }>();

  return <ProductDetails key={id} id={id}/>;
}
function ProductDetails({id}:{id:string}){
  const [product, setProduct] = useState<CardProduct | null>(null);
  const [failed,setFailed]=useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const controller=new AbortController();
    fetch("/api/cards/products",{signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json()})
      .then((d) => setProduct((d.products ?? []).find((p: CardProduct) => p.id === id) ?? null))
      .catch(()=>{if(!controller.signal.aborted)setFailed(true)})
      .finally(()=>{if(!controller.signal.aborted)setLoaded(true)});
    return ()=>controller.abort();
  }, [id]);

  if (!loaded) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-indigo/50">Loading…</p>
      </main>
    );
  }
  if (!product) {
    return (
      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-lg px-5 py-4">
          <Link href="/cards/new" className="text-sm font-semibold text-indigo">← Back</Link>
        </div>
        <div className="mx-auto max-w-lg p-4">{failed?<p role="alert">Couldn’t load this card. <button onClick={()=>location.reload()}>Try again</button></p>:<FeaturePreview kind="issue" open/>}</div>
      </main>
    );
  }


  return (
    <main className="min-h-screen bg-background pb-40">
      <div className={`${product.currency === "NGN" ? "bg-indigo" : "bg-slate-900"} px-5 pb-14 pt-4 text-white`}>
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <Link
            href="/cards/new"
            aria-label="Back"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white"
          >
            ←
          </Link>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-indigo">
            {product.currency} {product.formFactor === "physical" ? "Physical" : "Virtual"} Card
          </span>
        </div>
        <div className="mx-auto mt-4 max-w-lg">
          <h1 className="font-heading text-2xl font-bold">{product.name}</h1>
          <p className="mt-1 text-sm text-white/70">
            {product.brand.toUpperCase()} · {product.currency} {product.formFactor}
          </p>
        </div>
      </div>

      <div className="mx-auto -mt-6 max-w-lg px-5">
        <div className="rounded-3xl border border-indigo/10 bg-white p-5">
          <p className="mb-3 font-bold text-indigo">Details and description</p>
          {product.description && <p className="mb-4 text-sm text-indigo/70">{product.description}</p>}

          <div className="divide-y divide-indigo/5 rounded-2xl border border-indigo/10">
            <FeeLine label="Card creation fee" hint="One-time, charged when you create the card" value={fx(product.creationFeeMinor, product.currency)} />
          </div>

          <p className="mt-3 text-sm text-indigo/70">Review current test fees and limits before ordering. No live card will be issued.</p>
        </div>
        <div className="mt-4"><CardDesk initialProduct={id}/></div>
      </div>
    </main>
  );
}

function FeeLine({ label, hint, value }: { label: string; hint?: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm text-indigo">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-indigo/45">{hint}</p>}
      </div>
      <p className="shrink-0 text-right text-sm font-semibold text-indigo">{value}</p>
    </div>
  );
}
