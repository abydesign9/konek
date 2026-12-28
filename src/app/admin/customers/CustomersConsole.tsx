"use client";

import {useAdminAccess} from "@/components/AdminAccess";
import { useEffect, useState, useRef } from "react";
import { Card, PageHeader, Badge } from "@/components/adminUi";

interface Customer {
  id: string;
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
  const [companies,setCompanies]=useState<{id:string;legal_name:string;kyb_status:string;reg_number:string|null;business_type:string}[]>([]);
  const [companyError,failCompanies]=useState(false),[error,fail]=useState(false);
  const [loading,setLoading]=useState(true);
  const latest=useRef(0);
  const personal=scope!=="Business";
  const business=canReview&&scope!=="Personal";
  const rows=customers.filter(c=>!subset||c.status===subset);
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
  useEffect(() => load(), []);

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
      {msg && <p className="mb-3 text-sm font-semibold text-raviion-green">{msg}</p>}

      {personal&&!error&&!loading&&<div className="rv-access-stats">
       {["","suspended","closed"].map((s,i)=><button type="button" key={s} aria-pressed={s===subset} onClick={()=>setSubset(s)}>{["Personal profiles","Suspended","Closed"][i]}
       <strong>{customers.filter(c=>!s||c.status===s).length}</strong><small>In results · View records →</small></button>)}
      </div>}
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
           <Badge tone={c.kyb_status==="verified"?"green":"gold"}>{c.kyb_status}</Badge>
           <a className="rv-ctl" href={"/admin?business="+encodeURIComponent(c.id)+"#business-review"}>Review →</a></div>)}
        </section>}
        {personal&&<><h3>Personal profiles</h3>{error?<p role="alert">Could not load profiles. <button onClick={()=>load(q)}>Retry</button></p>:loading?<p role="status">Loading profiles…</p>:<div className="overflow-x-auto">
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
                    <p className="font-medium text-indigo">{c.full_name ?? "Unnamed"}</p>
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
                    <div className="flex gap-2 whitespace-nowrap">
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
