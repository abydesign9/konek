"use client";
import {minor,money} from "@/lib/books/math";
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
  const [csv, setCsv] = useState("mtn,08000000001,1000\nglo,08000000002,500");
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

  const [review,preview]=useState(false);
  const [uncertain,block]=useState(false);
  const lines=csv.split("\n").map(row=>row.trim()).filter(Boolean);
  const items=lines.slice(0,500).map(line=>{
    const fields=line.split(",").map(s=>s.trim());
    const [serviceType,network,phone,amount]=fields.length===3?["airtime",...fields]:fields;
    return {serviceType,network,phone:phone?.replace(/^\+?234(?=[789]\d{9}$)/,"0"),amountMinor:fields.length>4?-1:minor(amount??"")};
  });
  const total=items.reduce((sum,row)=>sum+row.amountMinor,0);
  function reviewBatch(){
    if(!campaignName.trim()||!lines.length||lines.length>500)return setUploadResult("Add a distribution name and between 1 and 500 rows.");
    const numbers=new Set<string>();
    for(const [i,row] of items.entries()){
      if(!["airtime","data"].includes(row.serviceType)||!["mtn","glo","airtel","9mobile"].includes(row.network)
        ||!/^0[789]\d{9}$/.test(row.phone)||row.amountMinor<=0)return setUploadResult("Check row "+(i+1)+". Use a supported network, a Nigerian mobile number and a positive naira amount.");
      const id=row.serviceType+":"+row.phone;
      if(numbers.has(id))return setUploadResult("Duplicate recipient and service on row "+(i+1)+". Check the list before continuing.");
      numbers.add(id);
    }
    if(!Number.isSafeInteger(total))return setUploadResult("Check the total value.");
    setUploadResult(null);preview(true);
  }
  async function send() {
    if(!review||uploading||uncertain||!mayDistribute||!kybVerified)return;
    setUploading(true);
    setUploadResult(null);
    try{
      const res=await businessFetch("/api/business/bulk-batches",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({purpose:campaignName.trim(),items,campaignId:campaignId||undefined}),
        signal:AbortSignal.timeout(30000)
      });
      const result=await res.json();
      if(!res.ok){
        if(res.status>=500&&result?.code!=="programme_unavailable")throw Error();
        setUploadResult(result?.error||"Unable to submit this distribution.");return;
      }
      const {delivered,failed,pending,batchId}=result;
      if(!batchId||![delivered,failed,pending].every(n=>Number.isInteger(n)&&n>=0)||delivered+failed+pending!==items.length)throw Error();
      setUploadResult("Batch "+batchId+" · Delivered "+delivered+" · Failed "+failed+" · Pending "+pending+(pending?". Do not resend pending rows.":""));
      setCsv("");load();
    }catch{
      block(true);setUploadResult("Result unavailable. Check distribution history before starting another batch. Do not resend this list.");
    }finally{preview(false);setUploading(false);}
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

            {review?<section aria-label="Distribution review">
              <h3 className="font-bold text-indigo">Distribution review</h3>
              <p className="break-words">{campaignName} · {items.length} recipients</p>
              {campaignId&&<p>Campaign · {campaignOptions.find(c=>c.id===campaignId)?.name}</p>}
              <strong className="my-2 block text-xl">{money(total,"NGN")}</strong>
              <p>Test benefits only. No live airtime or data will be sent.</p>
              <ul className="my-3 max-h-64 overflow-auto">
                {items.map(row=><li key={row.phone+row.serviceType} className="flex flex-wrap justify-between gap-2 border-b py-3 text-sm">
                  <span>{row.network.toUpperCase()} · {row.serviceType} · ••••{row.phone.slice(-4)}</span>
                  <b>{money(row.amountMinor,"NGN")}</b>
                </li>)}
              </ul>
              <div className="rv-actions">
                <button disabled={uploading} className="rv-ctl" onClick={()=>preview(false)}>Edit list</button>
                <button disabled={uploading} className="rv-ctl primary" onClick={()=>void send()}>{uploading?"Submitting…":"Confirm test distribution"}</button>
              </div>
            </section>:<>
            <label htmlFor="benefit-name" className="mb-2 block text-sm text-text-secondary">Distribution Name</label>
            <input
              id="benefit-name" value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              className="mb-4 w-full min-h-11 min-w-0 rounded-xl border border-border-soft px-4 py-2.5 text-sm"
            />

            {campaignOptions.length > 0 && (
              <>
                <label className="mb-2 block text-sm text-text-secondary">Link to campaign (optional)</label>
                <select
                  aria-label="Link to campaign" value={campaignId}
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
              aria-label="Benefit recipients" value={csv}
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
              onClick={reviewBatch}
              disabled={uploading||uncertain}
              className="rounded-xl bg-indigo px-6 py-3 font-semibold text-white disabled:opacity-50"
            >
              Review distribution
            </button>
            </>}
            {uploadResult && <p role="status" className="mt-3 break-words text-sm text-text-secondary">{uploadResult}</p>}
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
