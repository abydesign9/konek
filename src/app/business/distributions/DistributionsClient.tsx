"use client";
import {scheduleRead} from "@/lib/scheduleRead";
import { businessFetch } from "@/lib/business/scopedFetch";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BusinessShell } from "@/components/BusinessShell";

interface Batch {
  id: string;
  purpose: string;
  total_items: number;
  total_amount_minor: string;
  status: string;
  created_at: string;
}

interface CampaignOption {
  id: string;
  name: string;
  status: string;
}

function naira(minor: number | string) {
  return `₦${(Number(minor) / 100).toLocaleString()}`;
}

export function DistributionsClient() {
  const [businessName, setBusinessName] = useState<string | undefined>();
  const [kybVerified, setKybVerified] = useState(false);
  const [mayDistribute, setMayDistribute] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);

  const [campaignName, setCampaignName] = useState("Monthly Internet Allowance");
  const [csv, setCsv] = useState("mtn,08011112222,1000\nglo,08033334444,500");
  const [campaignId, setCampaignId] = useState("");
  const [campaignOptions, setCampaignOptions] = useState<CampaignOption[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<string | null>(null);

  const [filter,search]=useState("");
  const [unavailable,failed]=useState(false);
  const visible=batches.filter(b=>[b.purpose,b.status].join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
  function load() {
    failed(false);
    businessFetch("/api/business/me")
      .then((r) => r.json())
      .then((d) => {
        setBusinessName(d.business?.legal_name);
        setKybVerified(d.business?.kyb_status === "verified");
        setRole(d.role);
        setMayDistribute(Boolean(d.canDistribute));
      });
    businessFetch("/api/business/bulk-batches")
      .then((r) => r.json())
      .then(d=>{if(!Array.isArray(d.batches))throw Error();setBatches(d.batches);}).catch(()=>failed(true));
    businessFetch("/api/business/campaigns")
      .then((r) => r.json())
      .then((d) => setCampaignOptions((d.campaigns ?? []).filter((c: { status: string }) => c.status === "active")));
  }
  useEffect(() => scheduleRead(load), []);

  async function send() {
    setUploading(true);
    setUploadResult(null);
    const items = csv
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(",").map((s) => s.trim());
        const hasService = parts[0] === "airtime" || parts[0] === "data";
        const [serviceType, network, phone, amountNaira] = hasService ? parts : ["airtime", ...parts];
        return { serviceType, network, phone, amountMinor: Math.round(Number(amountNaira) * 100) };
      });

    const res = await businessFetch("/api/business/bulk-batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose: campaignName, items, campaignId: campaignId || undefined }),
    });
    setUploading(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setUploadResult(`Error: ${data.error}`);
      return;
    }
    setUploadResult(`Delivered ${data.delivered}, failed ${data.failed}`);
    load();
  }

  return (
    <BusinessShell businessName={businessName}>
      <div className="mx-auto max-w-4xl">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Staff benefits</h1>
        <p className="mt-1 text-sm text-text-secondary">Send airtime and data benefits to your employees.</p>

        {!kybVerified ? (
          <div className="raviion-card-shadow mt-5 rounded-2xl bg-white p-4 sm:p-6 text-center text-sm text-text-secondary">
            Distributions unlock once an admin verifies your KYB status.
          </div>
        ) : !mayDistribute ? (
          <div className="raviion-card-shadow mt-5 rounded-2xl bg-white p-4 sm:p-6 text-center text-sm text-text-secondary">
            Your role ({role}) can view distributions but not send them.
          </div>
        ) : (
          <div className="raviion-card-shadow mt-5 rounded-2xl bg-white p-4 sm:p-6">
            <h2 id="new-benefit" className="mb-4">New distribution</h2>

            <label className="mb-2 block text-sm text-text-secondary">Distribution Name</label>
            <input
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              className="mb-4 w-full min-h-11 min-w-0 rounded-xl border border-border-soft px-4 py-2.5 text-sm"
            />

            {campaignOptions.length > 0 && (
              <>
                <label className="mb-2 block text-sm text-text-secondary">Link to campaign (optional)</label>
                <select
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="mb-4 w-full min-h-11 min-w-0 rounded-xl border border-border-soft px-4 py-2.5 text-sm"
                >
                  <option value="">No campaign</option>
                  {campaignOptions.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </>
            )}

            <label className="mb-2 block text-sm text-text-secondary">
              Recipients — one per line: network,phone,amount₦ (or data,network,phone,amount₦)
            </label>
            <textarea
              value={csv}
              onChange={(e) => setCsv(e.target.value)}
              rows={5}
              className="mb-4 w-full min-h-11 min-w-0 rounded-xl border border-border-soft px-4 py-2.5 text-sm font-mono"
            />
            <p className="mb-4 text-xs text-text-secondary">
              Prefer picking from your directory instead of typing numbers?{" "}
              <Link href="/business/employees" className="font-semibold text-indigo hover:underline">
                Manage employees
              </Link>
              .
            </p>

            <button
              onClick={send}
              disabled={uploading}
              className="rounded-xl bg-indigo px-6 py-3 font-semibold text-white disabled:opacity-50"
            >
              {uploading ? "Sending…" : "Send Benefit"}
            </button>
            {uploadResult && <p className="mt-3 text-sm text-text-secondary">{uploadResult}</p>}
            <Link href="/business/recurring" className="mt-4 inline-block text-sm font-semibold text-indigo hover:underline">
              Make this recurring →
            </Link>
          </div>
        )}

        <h2 className="mt-8 font-heading text-base font-bold text-indigo">Distribution history</h2>
        <input className="rv-filter mt-3" type="search" value={filter} aria-label="Search distributions" onChange={e=>search(e.target.value)} placeholder="Search name or delivery status"/>
        {unavailable&&<p role="alert">History unavailable. <button className="rv-ctl" onClick={load}>Retry</button></p>}
        <div className="raviion-card-shadow mt-3 divide-y divide-border-soft rounded-2xl bg-white">
          {!unavailable&&batches.length === 0 && <p className="px-5 py-8 text-center text-sm text-text-secondary">No distributions yet.</p>}
          {filter&&!visible.length&&!unavailable&&<p className="p-5">No matching distributions.</p>}{visible.map((b) => (
            <div key={b.id} className="rv-person mx-5"><span>{b.purpose.slice(0,2).toUpperCase()}</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-indigo">{b.purpose}</p>
                <p className="text-xs text-text-secondary capitalize">
                  {b.total_items} employees · {b.status}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold text-indigo">{naira(b.total_amount_minor)}</p>
            </div>
          ))}
        </div>
      </div>
    </BusinessShell>
  );
}
