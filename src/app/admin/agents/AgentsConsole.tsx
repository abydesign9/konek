"use client";

import {scheduleRead} from "@/lib/scheduleRead";
import { useEffect, useMemo, useState } from "react";
import { Card, Grid, PageHeader } from "@/components/adminUi";

interface Agent {
  id: string;
  tier: string;
  address_state:"none"|"requested"|"attached";
  commission_rate: string;
  rate_revision:number;ngn_minor:number|null;
  status: string;
  created_at: string;
  approved_at: string | null;
  phone: string | null;
  email: string | null;
  full_name: string | null;
  float_minor: string;
  unpaid_minor: string;
  paid_minor: string;
  sales: string;
  mtd_minor: string;
}

interface Preview {agent:string;name:string;review:string|null;periods:{period:string;currency:string;orders:number;paid:number;unpaid:number}[]}
const display=(value:number,currency:string)=>new Intl.NumberFormat("en-NG",{style:"currency",currency}).format(value/100);

const TIERS = ["bronze", "silver", "gold"];

function naira(minor: number) {
  return `₦${(minor / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

const STATUS_CLASS: Record<string, string> = {
  active: "bg-raviion-green/10 text-raviion-green",
  pending: "bg-gold/15 text-gold",
  suspended: "bg-red-50 text-red-600",
  rejected: "bg-red-50 text-red-600",
  closed: "bg-slate-100 text-slate-500",
};

export function AgentsConsole({review=""}:{review?:string}) {
  const [preview,setPreview]=useState<Preview|null>(null);
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState(review);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function load() {
    fetch("/api/admin/agents")
      .then((r) => r.json())
      .then((d) => setAgents(d.agents ?? []))
      .catch(() => setAgents([]));
  }
  useEffect(() => scheduleRead(load), []);

  async function patch(id: string, body: Record<string, unknown>, note: string) {
    setPreview(null);
    setBusyId(id);
    setMessage(null);
    const res = await fetch(`/api/admin/agents/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusyId(null);
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? note : data.error ?? "Update failed");
    if (res.ok) load();
  }

  async function address(a:Agent){
    if(busyId)return;
    const request=a.address_state!=="requested";
    if(request&&!confirm("Ask the applicant to confirm their address with an in-app notice?"))return;
    setBusyId(a.id);setMessage(null);
    try{
      const r=await fetch("/api/admin/agents/"+a.id+"/address",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:request?"request":"attach"})});
      const result=await r.json();
      setMessage(r.ok?(request?"Address requested. Membership is pending.":"Address proof linked. Review membership separately."):(result.error||"Address review unavailable."));
      load();
    }catch{setMessage("Could not confirm the request. Reload the roster.");}
    finally{setBusyId(null);}
  }
  async function reviewCommissions(a:Agent){
    setBusyId(a.id);setMessage(null);setPreview(null);
    try{
      const res=await fetch("/api/admin/agents/"+a.id+"/pay-commissions",{cache:"no-store"});
      if(!res.ok)throw Error();
      setPreview({...await res.json(),agent:a.id,name:a.full_name||a.email||a.id});
    }catch{setMessage("Could not load commissions.");}
    finally{setBusyId(null);}
  }
  async function payCommissions(){
    if(!preview?.review||busyId||!confirm("Settle these test commissions separately by currency? No real funds will move."))return;
    setBusyId(preview.agent);setMessage(null);
    try{
      const res=await fetch("/api/admin/agents/"+preview.agent+"/pay-commissions",{method:"POST",
        headers:{"Content-Type":"application/json"},body:JSON.stringify({review:preview.review})});
      const data=await res.json();
      setMessage(res.ok?"Settled "+Object.entries(data.amounts).map(([k,n])=>display(Number(n),k)).join(", "):data.error||"Settlement unavailable.");
    }catch{setMessage("Could not confirm the result. Review the balance before retrying.");}
    finally{setBusyId(null);setPreview(null);load();}
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (agents ?? []).filter(
      (a) =>
        (status === "all" || a.status === status) &&
        (!q || a.id.toLowerCase()===q ||
          (a.full_name ?? "").toLowerCase().includes(q) ||
          (a.email ?? "").toLowerCase().includes(q) ||
          (a.phone ?? "").includes(q))
    );
  }, [agents, status, search]);

  const totals = useMemo(() => {
    const list = agents ?? [];
    return {
      total: list.length,
      pending: list.filter((a) => a.status === "pending").length,
      active: list.filter((a) => a.status === "active").length,
      unpaid: list.reduce((s, a) => s + Number(a.unpaid_minor), 0),
      float: list.reduce((s, a) => s + Number(a.float_minor), 0),
    };
  }, [agents]);

  return (
    <>
      <PageHeader
        title="Agent network"
        description="Review applications, set commission rates and check earnings in each currency."
      />

      <Grid>
        <div className="col-span-1 lg:col-span-12">
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
            {[
              { label: "Agents", value: String(totals.total) },
              { label: "Pending approval", value: String(totals.pending), tone: totals.pending ? "text-gold" : "" },
              { label: "Active", value: String(totals.active), tone: "text-raviion-green" },
              { label: "Unpaid · NGN", value: naira(totals.unpaid), tone: totals.unpaid ? "text-gold" : "" },
              { label: "Total float", value: naira(totals.float) },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-border-soft bg-white p-3">
                <p className="text-xs text-text-secondary">{s.label}</p>
                <p className={`mt-1 font-heading text-lg font-bold ${s.tone || "text-indigo"}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {visible.some(a=>a.status==="pending"&&a.address_state==="requested")&&<Card className="mb-5" title="Waiting for address proof">
            <p className="mb-3 text-sm text-text-secondary">Membership stays pending until the applicant has a new verified address. Linking the result leaves the approval decision with you.</p>
            {visible.filter(a=>a.status==="pending"&&a.address_state==="requested").map(a=>
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-3 text-sm">
                <div className="min-w-0 break-words"><b>{a.full_name||a.email||a.id}</b><p className="text-xs text-text-secondary">Address requested · Pending</p></div>
                <button disabled={!!busyId} className="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white" onClick={()=>address(a)}>Check for new proof</button>
              </div>)}
          </Card>}
          {visible.some(a=>a.status==="active")&&<details className="mb-4 rounded-2xl border bg-white p-4">
            <summary className="cursor-pointer font-semibold">Per-order commissions · NGN</summary>
            <p className="my-3 text-sm">New naira orders use this fixed amount instead of the percentage. Orders below it earn nothing. Leave blank to return to percentage pricing. Existing earnings stay unchanged.</p>
            {visible.filter(a=>a.status==="active").map(a=><form key={a.id+":"+a.rate_revision} className="flex flex-wrap items-end gap-3 border-t py-3"
             onSubmit={e=>{e.preventDefault();const v=String(new FormData(e.currentTarget).get("amount")||"");
              void patch(a.id,{revision:a.rate_revision,perOrder:v?Math.round(Number(v)*100):null},"New orders will use the updated rate.");}}>
             <label className="min-w-0 text-sm">{a.full_name||a.email} · {a.rate_revision?"v"+a.rate_revision:"Percentage"}
              <input className="mt-1 block w-full rounded-xl border p-3" name="amount" type="number" min="0.01" max="21474836.47" step="0.01"
                defaultValue={a.ngn_minor?a.ngn_minor/100:""} placeholder="₦ per order"/></label>
             <button disabled={!!busyId} className="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white">Save rate</button>
            </form>)}
          </details>}
          {preview&&<Card className="mb-5" title="Commission review">
            <h3 className="break-words font-semibold">{preview.name}</h3>
            <p className="my-2 text-sm">Amounts earned at the time of sale, grouped by Lagos month. Suspension preserves earlier earnings.</p>
            {!preview.periods.length&&<p>No commission recorded.</p>}
            {preview.periods.map(r=><div key={r.period+r.currency} className="grid grid-cols-2 gap-2 border-t py-3 text-sm sm:grid-cols-4">
              <strong>{r.period} · {r.currency}</strong><span>{r.orders} {r.orders===1?"order":"orders"}</span>
              <span>Paid {display(r.paid,r.currency)}</span><b>Due {display(r.unpaid,r.currency)}</b>
            </div>)}
            <button className="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white disabled:opacity-40"
              disabled={!preview.review||!!busyId} onClick={payCommissions}>Settle test commissions</button>
            <button className="p-3 text-sm" disabled={!!busyId} onClick={()=>setPreview(null)}>Close</button>
          </Card>}
          <Card
            title="Agent roster · NGN"
            action={
              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                <select
                  aria-label="Filter agents by status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="rounded-lg border border-border-soft px-2 py-1.5 text-xs"
                >
                  <option value="all">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, phone…"
                  aria-label="Search agents"
                  className="w-full sm:w-48 min-w-0 min-h-11 max-w-full rounded-xl border border-border-soft px-3 py-2 text-xs"
                />
              </div>
            }
          >
            {message && <p className="mb-3 text-xs font-semibold text-raviion-green">{message}</p>}

            {agents === null ? (
              <p className="text-sm text-text-secondary">Loading…</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="border-b border-border-soft text-xs uppercase tracking-wide text-text-secondary">
                    <tr>
                      <th className="py-2 pr-3">Agent</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Tier</th>
                      <th className="py-2 pr-3">Rate</th>
                      <th className="py-2 pr-3 text-right">Sales</th>
                      <th className="py-2 pr-3 text-right">MTD</th>
                      <th className="py-2 pr-3 text-right">Float</th>
                      <th className="py-2 pr-3 text-right">Unpaid</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((a) => {
                      const unpaid = Number(a.unpaid_minor);
                      return (
                        <tr key={a.id} className="border-b border-border-soft">
                          <td className="py-2 pr-3">
                            <p className="font-medium text-indigo">{a.full_name ?? "—"}</p>
                            <p className="text-[11px] text-text-secondary">{a.email ?? a.phone ?? a.id.slice(0, 8)}</p>
                          </td>
                          <td className="py-2 pr-3">
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_CLASS[a.status] ?? ""}`}>
                              {a.status}
                            </span>
                          </td>
                          <td className="py-2 pr-3">
                            <select
                              aria-label={`Agent tier for ${a.full_name || a.id}`}
                              value={a.tier}
                              disabled={busyId === a.id}
                              onChange={(e) => patch(a.id, { tier: e.target.value }, "Tier updated.")}
                              className="rounded-lg border border-border-soft px-2 py-1 text-xs capitalize"
                            >
                              {TIERS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 pr-3">
                            {a.ngn_minor?<b>{naira(a.ngn_minor)} / order</b>:<div className="flex items-center gap-1">
                              <input
                                aria-label={`Commission rate in percent for ${a.full_name || a.id}`}
                                defaultValue={(Number(a.commission_rate) * 100).toFixed(1)}
                                disabled={busyId === a.id}
                                onBlur={(e) => {
                                  const pct = Number(e.target.value);
                                  if (!Number.isFinite(pct)) return;
                                  const rate = pct / 100;
                                  if (Math.abs(rate - Number(a.commission_rate)) < 1e-9) return;
                                  patch(a.id, { commissionRate: rate }, "Commission rate updated.");
                                }}
                                className="w-14 rounded-lg border border-border-soft px-2 py-1 text-right text-xs tabular-nums"
                              />
                              <span className="text-xs text-text-secondary">%</span>
                            </div>}
                          </td>
                          <td className="py-2 pr-3 text-right text-xs tabular-nums">{a.sales}</td>
                          <td className="py-2 pr-3 text-right text-xs tabular-nums">{naira(Number(a.mtd_minor))}</td>
                          <td className="py-2 pr-3 text-right text-xs tabular-nums">{naira(Number(a.float_minor))}</td>
                          <td className={`py-2 pr-3 text-right text-xs tabular-nums ${unpaid ? "font-semibold text-gold" : ""}`}>
                            {naira(unpaid)}
                          </td>
                          <td className="py-2">
                            <div className="flex flex-wrap gap-1.5">
                              {a.status==="pending"&&(a.address_state==="attached"?<span className="p-2 text-xs">Proof linked</span>:
                                <button disabled={!!busyId} onClick={()=>address(a)} className="rounded-lg border px-3 py-2 text-xs font-semibold">
                                  {a.address_state==="requested"?"Link verified proof":"Request address proof"}
                                </button>)}
                              {a.status !== "active" && a.address_state!=="requested" && (
                                <button
                                  onClick={() => patch(a.id, { status: "active" }, "Agent approved.")}
                                  disabled={busyId === a.id}
                                  className="rounded-lg bg-raviion-green px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                                >
                                  {a.status === "pending" ? "Approve" : "Reinstate"}
                                </button>
                              )}
                              {a.status === "active" && (
                                <button
                                  onClick={() => patch(a.id, { status: "suspended" }, "Agent suspended.")}
                                  disabled={busyId === a.id}
                                  className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 disabled:opacity-50"
                                >
                                  Suspend
                                </button>
                              )}
                              {a.status === "pending" && (
                                <button
                                  onClick={() => patch(a.id, { status: "rejected" }, "Application rejected.")}
                                  disabled={busyId === a.id}
                                  className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              )}
                              <button onClick={()=>reviewCommissions(a)} disabled={!!busyId}
                                className="rounded-lg bg-indigo px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">
                                Review accruals
                              </button>
                              {a.status !== "closed" && (
                                <button
                                  onClick={() => {
                                    if (confirm("Remove this agent? Their history is kept but they can no longer sell.")) {
                                      patch(a.id, { status: "closed" }, "Agent removed.");
                                    }
                                  }}
                                  disabled={busyId === a.id}
                                  className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 disabled:opacity-50"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {visible.length === 0 && <p className="py-6 text-center text-sm text-text-secondary">No agents match these filters.</p>}
              </div>
            )}
          </Card>
        </div>
      </Grid>
    </>
  );
}
