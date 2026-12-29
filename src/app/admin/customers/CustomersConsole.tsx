"use client";

import {scheduleRead} from "@/lib/scheduleRead";
import {csv} from "@/lib/books/report";
import {useAdminAccess} from "@/components/AdminAccess";
import { useEffect, useState, useRef } from "react";
import { Card, PageHeader, Badge } from "@/components/adminUi";

interface Customer {
  id: string;
  product:"personal"|"business"|"legacy";
  full_name: string | null;
  email: string | null;
  phone: string;
  country_code: string;
  status: string;
  kyc_tier: number;
  kyc_status: string;
  ngn_minor: number;
  usd_minor: number;
  created_at: string;
}

const STATUS_TONE: Record<string, "green" | "gold" | "red" | "neutral"> = {
  active: "green",
  suspended: "gold",
  closed: "red",
};

export function CustomersConsole() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const {grants}=useAdminAccess();
  const canReview=grants.includes("business.approve");
  const [scope,setScope]=useState("All"),[subset,setSubset]=useState("");
  const [companies,setCompanies]=useState<{id:string;legal_name:string;management_only:boolean;kyb_status:string;reg_number:string|null;business_type:string}[]>([]);
  const [companyError,failCompanies]=useState(false),[error,fail]=useState(false);
  const [loading,setLoading]=useState(true);
  const latest=useRef(0);
  const [profile,showProfile]=useState("");
  const profiles=customers.filter(c=>scope==="All"||c.product==="legacy"||c.product===scope.toLowerCase());
  const business=canReview&&scope!=="Personal";
  const rows=profiles.filter(c=>!subset||c.status===subset);
  const firms=companies.filter(c=>[c.legal_name,c.reg_number,c.business_type,c.kyb_status].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  useEffect(()=>{
    if(!canReview)return;
    const controller=new AbortController();
    fetch("/api/admin/business",{signal:controller.signal,cache:"no-store"}).then(async r=>{
      if(!r.ok)throw Error();
      const d=await r.json();
      if(!Array.isArray(d.businesses))throw Error();
      if(!controller.signal.aborted)setCompanies(d.businesses);
    }).catch(()=>{if(!controller.signal.aborted)failCompanies(true);});
    return ()=>controller.abort();
  },[canReview]);
  function load(search = "") {
    const revision=++latest.current;
    setLoading(true);fail(false);
    fetch(`/api/admin/customers?q=${encodeURIComponent(search)}`)
      .then((r) => r.json())
      .then(d=>{if(!Array.isArray(d.customers))throw Error();if(latest.current===revision)setCustomers(d.customers);})
      .catch(()=>{if(latest.current===revision){fail(true);setCustomers([]);}})
      .finally(()=>{if(latest.current===revision)setLoading(false);});
  }
  useEffect(() => scheduleRead(load), []);

  function exportVisible(){
    const data=[["Scope","Reference","Status","Verification"],
      ...rows.map(c=>[c.product,c.id,c.status,c.kyc_status]),
      ...(business?firms.map(c=>["Business",c.id,"",c.management_only?"Management only":c.kyb_status]):[])];
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([csv(data)],{type:"text/csv;charset=utf-8"}));
    link.download="account-status.csv";link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  async function setStatus(c: Customer, status: string, label: string) {
    if (!confirm(`${label} ${c.full_name ?? c.email ?? c.phone}?`)) return;
    setBusy(c.id);
    const res = await fetch(`/api/admin/customers/${c.id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setBusy(null);
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? `${label} done.` : d.error ?? "Failed");
    if (res.ok) load(q);
  }

  return (
    <>
      {canReview&&<nav className="rv-actions mb-5" aria-label="Account type">{["All","Personal","Business"].map(s=><button type="button" key={s} className="rv-ctl" aria-pressed={scope===s} onClick={()=>{setScope(s);setSubset("");}}>{s}</button>)}</nav>}
      <PageHeader
        title="Customers"
        description="Search accounts and review verification. Closing an account ends access and preserves its financial history."
      />
      <div className="rv-actions mb-5">
        <button className="rv-ctl" disabled={loading||error||(business&&companyError)||(!rows.length&&!(business&&firms.length))} onClick={exportVisible}>Export visible statuses</button>
        <details className="rv-sections"><summary>Add account</summary>
          <p>Share a registration link so the account holder can verify their details.</p>
          {["Personal","Business"].map(kind=><button key={kind} className="rv-ctl" onClick={async()=>{
            const url=location.origin+(kind==="Business"?"/business-signup":"/signup");
            try{await navigator.clipboard.writeText(url);setMsg(kind+" registration link copied.");}catch{setMsg(url);}
          }}>Copy {kind.toLowerCase()} link</button>)}
        </details>
        {grants.includes("kyc.review")&&<a className="rv-ctl" href="/admin/kyc">Identity checks →</a>}
      </div>
      {msg && <p className="mb-3 text-sm font-semibold text-raviion-green">{msg}</p>}

      {!error&&!loading&&<div className="rv-access-stats">
       {["","suspended","closed"].map((s,i)=><button type="button" key={s} aria-pressed={s===subset} onClick={()=>setSubset(s)}>{["Login profiles","Suspended","Closed"][i]}
       <strong>{profiles.filter(c=>!s||c.status===s).length}</strong><small>In results · View records →</small></button>)}
      </div>}
      {business&&!companyError&&<div className="rv-access-stats">{["","pending","verified"].map((s,i)=><div className="rv-surface mb-4" key={s}>{["Businesses in results","Awaiting verification","Verified"][i]}<strong>{firms.filter(c=>!s||(!c.management_only&&c.kyb_status===s)).length}</strong></div>)}</div>}
      {rows.filter(c=>c.id===profile).map(c=><section className="rv-surface mb-4" key={c.id} aria-label="Account details">
        <button className="rv-ctl float-right" onClick={()=>showProfile("")}>Dismiss</button>
        <h2>{c.full_name||"Account details"}</h2>
        <p className="break-all">{c.id}</p><p>{c.email} · {c.phone}</p>
        <p>Joined {c.created_at.slice(0,10)} · {c.country_code} · {c.status}</p>
        <p>Tier {c.kyc_tier} · {c.kyc_status}</p>
        {grants.includes("kyc.review")&&<a className="rv-ctl" href={"/admin/kyc?customer="+encodeURIComponent(c.id)}>Review submissions →</a>}
      </section>)}
      <Card
        title="Account directory"
        action={
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSubset("");load(e.target.value);
            }}
            aria-label="Search accounts" placeholder="Search accounts…"
            className="w-56 min-h-11 max-w-full rounded-xl border border-border-soft px-3 py-2 text-xs"
          />
        }
      >
        {business&&<section className="mb-6"><h3>Businesses</h3>
         {companyError?<p role="alert">Company records unavailable. Refresh to try again.</p>:!firms.length?<p>No matching businesses.</p>:firms.map(c=><div className="rv-person" key={c.id}>
           <span>{c.legal_name.slice(0,2).toUpperCase()}</span><div><b>{c.legal_name}</b><p>{c.business_type} · {c.reg_number||"No registration number"}</p></div>
           <Badge tone={c.kyb_status==="verified"?"green":"gold"}>{c.management_only?"Management only":c.kyb_status}</Badge>
           <a className="rv-ctl" href={"/admin?business="+encodeURIComponent(c.id)+"#business-review"}>Review →</a></div>)}
        </section>}
        {<><h3>{scope==="All"?"Customer":scope} login profiles</h3>{error?<p role="alert">Could not load profiles. <button onClick={()=>load(q)}>Retry</button></p>:loading?<p role="status">Loading profiles…</p>:<div className="overflow-x-auto">
          <table className="rv-history w-full text-left text-sm">
            <thead className="border-b border-border-soft text-xs uppercase text-text-secondary">
              <tr>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Country</th>
                <th className="py-2 pr-3">Tier</th>
                <th className="py-2 pr-3 text-right">NGN</th>
                <th className="py-2 pr-3 text-right">USD</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-b border-border-soft">
                  <td data-title="Customer" className="py-2 pr-3">
                    <p className="font-medium text-indigo">{c.full_name ?? "Unnamed"}</p><small>{c.product==="legacy"?"Existing shared identity":c.product==="business"?"Business":"Personal"}</small>
                    <p className="text-[11px] text-text-secondary">{c.email ?? c.phone}</p>
                  </td>
                  <td data-title="Country" className="py-2 pr-3">{c.country_code}</td>
                  <td data-title="Tier" className="py-2 pr-3">
                    {c.kyc_tier} · {c.kyc_status}
                  </td>
                  <td data-title="NGN" className="py-2 pr-3 text-right tabular-nums">₦{(c.ngn_minor / 100).toLocaleString()}</td>
                  <td data-title="USD" className="py-2 pr-3 text-right tabular-nums">${(c.usd_minor / 100).toLocaleString()}</td>
                  <td data-title="Status" className="py-2 pr-3">
                    <Badge tone={STATUS_TONE[c.status] ?? "neutral"}>{c.status}</Badge>
                  </td>
                  <td data-title="Actions" className="py-2">
                    <div className="flex flex-wrap gap-2">
                      <button className="text-xs font-semibold text-indigo" onClick={()=>{showProfile(c.id);requestAnimationFrame(()=>document.querySelector('[aria-label="Account details"]')?.scrollIntoView({block:"center"}));}}>View</button>
                      {c.status === "active" ? (
                        <button onClick={() => setStatus(c, "suspended", "Suspend")} disabled={busy === c.id} className="text-xs font-semibold text-gold">
                          Suspend
                        </button>
                      ) : (
                        <button onClick={() => setStatus(c, "active", "Reactivate")} disabled={busy === c.id} className="text-xs font-semibold text-raviion-green">
                          Reactivate
                        </button>
                      )}
                      {c.status !== "closed" && (
                        <button onClick={() => setStatus(c, "closed", "Close account for")} disabled={busy === c.id} className="text-xs font-semibold text-red-600">
                          Close
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-sm text-text-secondary">
                    No customers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>}</>}
      </Card>
    </>
  );
}
