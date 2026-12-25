"use client";
import { businessFetch, downloadBusinessFile } from "@/lib/business/scopedFetch";

import { useEffect, useState } from "react";
import { BusinessShell } from "@/components/BusinessShell";

interface Reports {
  monthMinor: number;
  allTimeMinor: number;
  batchCount: number;
  byPurpose: { purpose: string; amount_minor: string; items: string }[];
  byService: { service_type: string; delivered: string; failed: string; amount_minor: string }[];
}

function naira(minor: number | string) {
  return `₦${(Number(minor) / 100).toLocaleString()}`;
}

export function ReportsClient() {
  const [businessName, setBusinessName] = useState<string | undefined>();
  const [reports, setReports] = useState<Reports | null>(null);

  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    businessFetch("/api/business/me")
      .then((r) => r.json())
      .then((d) => setBusinessName(d.business?.legal_name));
    businessFetch("/api/business/reports")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d ? setReports(d) : setUnavailable(true))
      .catch(() => setUnavailable(true));
  }, []);

  const deliveredTotal = reports?.byService.reduce((s, r) => s + Number(r.delivered), 0) ?? 0;
  const failedTotal = reports?.byService.reduce((s, r) => s + Number(r.failed), 0) ?? 0;
  const successRate = deliveredTotal + failedTotal > 0 ? (deliveredTotal / (deliveredTotal + failedTotal)) * 100 : null;
  const serviceTotal = reports?.byService.reduce((sum, row) => sum + Number(row.amount_minor), 0) ?? 0;

  return (
    <BusinessShell businessName={businessName}>
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Reports</h1>
            <p className="mt-1 text-sm text-text-secondary">Connectivity spend across every distribution.</p>
          </div>
          <button type="button" onClick={()=>downloadBusinessFile("/api/business/reports/export")} className="min-h-11 rounded-xl border border-border-soft bg-white px-4 py-2 text-sm font-semibold text-indigo hover:bg-hover-tint">
            Export CSV
          </button>
        </div>

        {!reports ? <p role="status" className="mt-5 rounded-2xl bg-white p-5 text-indigo">{unavailable ? "Reports unavailable. Reload to try again." : "Loading reports…"}</p> : <>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="raviion-card-shadow rounded-2xl bg-white p-5">
            <p className="break-words font-heading text-xl tabular-nums font-bold text-indigo">{naira(reports?.monthMinor ?? 0)}</p>
            <p className="mt-1 text-sm text-text-secondary">This month</p>
          </div>
          <div className="raviion-card-shadow rounded-2xl bg-white p-5">
            <p className="break-words font-heading text-xl tabular-nums font-bold text-indigo">{naira(reports?.allTimeMinor ?? 0)}</p>
            <p className="mt-1 text-sm text-text-secondary">All time · {reports?.batchCount ?? 0} distributions</p>
          </div>
          <div className="raviion-card-shadow rounded-2xl bg-white p-5">
            <p className="break-words font-heading text-xl tabular-nums font-bold text-indigo">{successRate === null ? "No deliveries" : successRate.toFixed(1)+"%"}</p>
            <p className="mt-1 text-sm text-text-secondary">Distribution success</p>
          </div>
        </div>

        <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
        <section className="min-w-0 rounded-2xl bg-white p-5 raviion-card-shadow">
        <h2 className="font-heading text-base font-bold text-indigo">Spend by service</h2>
        <div className="mt-3 divide-y divide-border-soft">
          {(reports?.byService.length ?? 0) === 0 && (
            <p className="px-5 py-8 text-center text-sm text-text-secondary">No spend recorded yet.</p>
          )}
          {reports?.byService.map((s) => (
            <div key={s.service_type} className="flex flex-wrap items-center justify-between gap-2 break-words py-4">
              <span className="text-sm min-w-0 max-w-full font-medium capitalize text-indigo">{s.service_type ?? "Unknown"}</span>
              <span className="text-sm text-text-secondary">
                {naira(s.amount_minor)}
              </span>
              <div aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-indigo/5">
                <div className="h-full rounded-full bg-indigo" style={{width: serviceTotal > 0 ? 100 * Number(s.amount_minor) / serviceTotal + "%" : "0%"}} />
              </div>
              <span className="text-xs text-text-secondary">
                {s.delivered} delivered · {s.failed} failed
              </span>
            </div>
          ))}
        </div>

        </section>
        <section className="min-w-0 rounded-2xl bg-white p-5 raviion-card-shadow">
        <h2 className="font-heading text-base font-bold text-indigo">By distribution name</h2>
        <div className="mt-3 divide-y divide-border-soft">
          {(reports?.byPurpose.length ?? 0) === 0 && (
            <p className="px-5 py-8 text-center text-sm text-text-secondary">No distributions yet.</p>
          )}
          {reports?.byPurpose.map((p) => (
            <div key={p.purpose} className="flex flex-wrap items-center justify-between gap-2 break-words py-4">
              <span className="text-sm min-w-0 max-w-full font-medium text-indigo">{p.purpose}</span>
              <span className="text-sm text-text-secondary">
                {p.items} employees · {naira(p.amount_minor)}
              </span>
            </div>
          ))}
        </div>
        </section>
        </div>
        </>}
      </div>
    </BusinessShell>
  );
}
