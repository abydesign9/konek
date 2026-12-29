"use client";
import {recordScopes} from "@/lib/books/model";
import {scheduleRead} from "@/lib/scheduleRead";
import {ControlLink} from "../WorkspaceControls";
import { businessFetch } from "@/lib/business/scopedFetch";

import { useEffect, useState } from "react";
import { BusinessShell } from "@/components/BusinessShell";

interface ApiKey {
  id: string;
  label: string;
  key_prefix: string;
  mode: "sandbox" | "live";
  status: string;
  last_used_at: string | null;
  created_at: string;
}

interface ApiRequestLog {
  id: string;
  method: string;
  path: string;
  status_code: number;
  key_label: string;
  created_at: string;
}

export function ApiClient() {
  const [businessName, setBusinessName] = useState<string | undefined>();
  const [role, setRole] = useState<string | null>(null);
  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [requests, setRequests] = useState<ApiRequestLog[] | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [label, setLabel] = useState("");
  const mode="sandbox";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  const [readError,setReadError]=useState(false);
  function load() {
    setReadError(false);
    businessFetch("/api/business/me").then((r) => r.json()).then((d) => {
      setBusinessName(d.business?.legal_name);
      setRole(d.role);
      if(!["owner","admin"].includes(d.role)){setKeys(null);setRequests(null);setRevealedKey(null);return;}
    businessFetch("/api/business/api-keys").then((r) => r.json()).then(d=>{if(!Array.isArray(d.keys))throw Error();setKeys(d.keys);}).catch(()=>{setKeys(null);setReadError(true);});
    businessFetch("/api/business/api-keys/requests").then((r) => r.json()).then(d=>{if(!Array.isArray(d.requests))throw Error();setRequests(d.requests);}).catch(()=>{setRequests(null);setReadError(true);});
    }).catch(()=>{setRole(null);setRevealedKey(null);setReadError(true);});
  }
  useEffect(() => scheduleRead(load), []);
  useEffect(()=>{
    if(!revealedKey)return;
    const clear=()=>setRevealedKey(null);
    const timer=setTimeout(clear,60000);
    window.addEventListener("blur",clear);
    window.addEventListener("pagehide",clear);
    return ()=>{clearTimeout(timer);window.removeEventListener("blur",clear);window.removeEventListener("pagehide",clear);};
  },[revealedKey]);

  const canManage = role === "owner" || role === "admin";

  async function createKey() {
    if(busy||!canManage)return;
    if (!label.trim()) return setError("Give the key a label");
    setError(null);
    setBusy(true);
    try {
    const res = await businessFetch("/api/business/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label, mode }),
    });
    const d = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(d.error ?? "Could not create key");
      return;
    }
    setRevealedKey(d.key);
    setLabel("");
    setShowCreate(false);
    load();
    } catch {setError("Could not confirm creation. Refresh the key list before trying again.");load();}
    finally {setBusy(false);}
  }

  async function revoke(id: string) {
    if (!confirm("Revoke this key? Anything using it will stop working immediately.")) return;
    setBusy(true);setError(null);
    try{
      const res=await businessFetch(`/api/business/api-keys/${id}`, { method: "DELETE" });
      if(!res.ok)throw Error();
      setRevealedKey(null);
    }catch{setError("Could not confirm revocation. Check the key status.");}
    finally{setBusy(false);load();}
  }

  if(!canManage)return <BusinessShell businessName={businessName}><h1>Developer tools</h1>
    <p role="status">{readError?"Could not check access.":role?"Only the owner or a workspace administrator can manage integrations.":"Checking access…"}</p>
    {readError&&<button onClick={load}>Try again</button>}</BusinessShell>;
  return (
    <BusinessShell businessName={businessName}>
      <div className="mx-auto max-w-4xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Developer tools</h1>
            <p className="mt-1 text-sm text-text-secondary">Manage API access, review requests and check integration requirements.</p>
          </div>
          {canManage && (
            <button onClick={() => { setShowCreate((s) => !s); setRevealedKey(null); }} className="shrink-0 rounded-xl bg-indigo px-4 py-2.5 text-sm font-semibold text-white">
              + New key
            </button>
          )}
        </div>

        <section className="rv-surface rv-controls mt-6">
          <ControlLink icon="AK" href="#keys" title="API keys" note="Review access and key status" action="Review"/>
          <ControlLink icon="AR" href="#requests" title="API requests" note="Check recent calls and response codes" action="View"/>
          <ControlLink icon="D" href="#docs" title="Documentation" note="Sandbox requests and limits" action="Open"/>
          <small>Workspace owners can test payment webhooks in Books preferences in the isolated lab.</small>
        </section>
        {readError&&<p role="alert">Some records could not be loaded. <button className="rv-ctl" onClick={load}>Retry</button></p>}
        {error&&<p role="alert" className="mt-3 text-red-700">{error}</p>}
        {revealedKey && (
          <div className="raviion-card-shadow mt-5 rounded-2xl border border-gold/40 bg-gold/10 p-4">
            <p className="text-sm font-bold text-indigo">Save this test key privately. It disappears after one minute or when you leave this window.</p>
            <code className="mt-2 block overflow-x-auto rounded-lg bg-white px-3 py-2.5 text-xs">{revealedKey}</code>
            <button onClick={() => setRevealedKey(null)} className="mt-2 text-xs font-semibold text-indigo/60 hover:text-indigo">Done, I&apos;ve copied it</button>
          </div>
        )}

        {showCreate && (
          <div className="raviion-card-shadow mt-5 rounded-2xl border border-border-soft bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              <input aria-label="Key label" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Key label, e.g. Payroll" className="min-w-0 w-full sm:flex-1 rounded-xl border border-border-soft px-3 py-2.5 text-sm" />
              <span className="text-sm font-semibold text-indigo">Sandbox only</span>
              <button onClick={createKey} disabled={busy} className="rounded-xl bg-raviion-green px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                {busy ? "Creating…" : "Create"}
              </button>
            </div>

          </div>
        )}

        <div id="keys" className="scroll-mt-24 raviion-card-shadow mt-6 divide-y divide-border-soft rounded-2xl bg-white">
          {(keys ?? []).map((k) => (
            <div key={k.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-indigo">{k.label}</p>
                <p className="text-xs text-text-secondary">
                  <code>{k.key_prefix}</code> · {k.mode} · {k.last_used_at ? `last used ${new Date(k.last_used_at).toLocaleDateString()}` : "never used"}
                </p>
              </div>
              {k.status === "active" ? (
                canManage && (
                  <button disabled={busy} onClick={() => revoke(k.id)} className="shrink-0 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600">
                    Revoke
                  </button>
                )
              ) : (
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">revoked</span>
              )}
            </div>
          ))}
          {keys !== null && keys.length === 0 && (
            <p className="p-10 text-center text-sm text-text-secondary">No API keys yet.</p>
          )}
        </div>

        <div className="raviion-card-shadow mt-6 rounded-2xl border border-border-soft bg-white p-5">
          <p id="docs" className="scroll-mt-28 mb-3 text-sm font-bold text-indigo">Validate a distribution</p>
          <pre className="overflow-x-auto rounded-xl bg-indigo/[0.04] p-4 text-xs leading-relaxed text-indigo/80">
{`POST https://YOUR_DOMAIN/api/v1/business/distributions
Authorization: Bearer <sandbox key>
Content-Type: application/json

{
  "purpose": "December data bonus",
  "items": [
    { "serviceType": "data", "network": "mtn", "phone": "08011112222", "amountMinor": 100000 }
  ]
}`}
          </pre>
          <p className="mt-3 text-xs text-text-secondary">
            This sandbox validates up to 500 rows without dispatching or debiting a wallet. Enter amounts in kobo.
            If a request is limited, wait for the Retry-After interval before trying again.
          </p>
          <h2 className="mt-5 font-bold text-indigo">Invoice summaries</h2>
          <p className="mt-2 text-sm">Owners can grant one test key read access in Business Books → Preferences.
            Results exclude contact information and private notes.</p>
          <code className="block mt-2 break-all text-xs">GET /api/v1/business/books/invoices?page=1</code>
          <p className="mt-2 text-xs">Use the approved sandbox key. Each page contains up to 25 invoices. Add &amp;currency=NGN to filter. USD, EUR and GBP are also supported.</p>
          <h3 className="mt-4 font-bold">Workspace records</h3>
          <code className="block mt-2 break-all text-xs">GET /api/v1/business/books/records?resource=inventory&amp;page=1</code>
          <p className="mt-2 text-xs">Each resource needs its own approved plan permission. Choose one of {recordScopes.join(", ")}. Each request shares the invoice allowance. Only the isolated test environment supports these reads.</p>
          <h3 className="mt-4 font-bold">Invoice reports</h3>
          <code className="block mt-2 break-all text-xs">GET /api/v1/business/books/invoices?view=summary</code>
          <p className="mt-2 text-xs">Requires a test plan with invoice API reports. Returns counts and face and paid amounts by currency and status. Drafts are excluded. Each request uses one plan request. No customer details are included.</p>
        </div>

        <p id="requests" className="scroll-mt-24 mb-3 mt-8 text-sm font-bold text-indigo">Recent API activity</p>
        <div className="raviion-card-shadow divide-y divide-border-soft rounded-2xl bg-white">
          {(requests ?? []).map((r) => (
            <div key={r.id} className="flex items-center justify-between p-4 text-sm">
              <div>
                <p className="font-semibold text-indigo">{r.method} {r.path}</p>
                <p className="text-xs text-text-secondary">{r.key_label} · {new Date(r.created_at).toLocaleString()}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${r.status_code < 300 ? "bg-raviion-green/10 text-raviion-green" : "bg-red-50 text-red-600"}`}>
                {r.status_code}
              </span>
            </div>
          ))}
          {requests !== null && requests.length === 0 && (
            <p className="p-10 text-center text-sm text-text-secondary">No API calls yet.</p>
          )}
        </div>
      </div>
    </BusinessShell>
  );
}
