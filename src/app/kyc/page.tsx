"use client";
import {accountFetch} from "@/components/AccountLink";

import { IdentityCard, type Identity } from "./status/IdentityCard";
import { CheckConsent } from "./CheckConsent";
import Link from "@/components/AccountLink";
import { useEffect, useState } from "react";
import {MenuPanel,Orb} from "@/components/V7Panels";
import { PageHeader } from "@/components/PageHeader";

interface MethodOption {
  code: string;
  label: string;
  kind: "number_lookup" | "document" | "biometric" | "address";
}
interface RequirementView {
  tier: number;
  label: string;
  satisfied: boolean;
  missingGroups: { methods: MethodOption[] }[];
}
interface Overview {
  identity: Identity;
  country: string;
  tier: number;
  tierLabel: string;
  verifiedMethods: string[];
  requirements: RequirementView[];
}

const NUMBER_HINT: Record<string, string> = {
  bvn: "11-digit BVN",
  nin: "11-digit NIN",
  ssn_last4: "Last 4 of SSN",
  aadhaar: "12-digit Aadhaar",
};

export default function KycPage() {
  const [consent,setConsent] = useState(false);
  const [data, setData] = useState<Overview | null>(null);
  const [busyMethod, setBusyMethod] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function load() {
    accountFetch("/api/kyc/overview")
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then(setData)
      .catch(() => setError("Could not load verification status"));
  }
  useEffect(load, []);

  async function verifyNumber(method: string) {
    const value = (values[method] ?? "").trim();
    if (!value || !consent) return;
    setBusyMethod(method);
    setError(null);
    setNotice(null);
    try {
      const res = await accountFetch("/api/kyc/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method, value, consent, version:"identity-check-v1" }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error ?? "Verification failed");
        load();
        return;
      }
      setNotice("Simulated check recorded. Review your current status below.");
      setValues((v) => ({ ...v, [method]: "" }));
      load();
    } catch {
      setError("Couldn’t confirm the result. Refresh your status before retrying.");
    } finally {
      setBusyMethod(null);
      setConsent(false);
    }
  }

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-indigo/50">{error ?? "Loading verification…"}</p>
      </main>
    );
  }

  if (!["none","verified","renewing"].includes(data.identity.status)) {
    return <main className="min-h-screen bg-background pb-28">
      <PageHeader title="Verify identity" backHref="/home"/>
      <div className="mx-auto max-w-lg px-4 py-4 sm:px-6"><IdentityCard data={data.identity}/><Link href="/kyc/status" className="mt-5 block text-center font-semibold text-indigo underline">View review requests and appeals</Link></div>
    </main>;
  }
  const maxTier = data.requirements.reduce((m, r) => Math.max(m, r.tier), 2);
  const progress = maxTier > 0 ? Math.round((data.tier / maxTier) * 100) : 0;

  return (
    <main className="min-h-screen bg-background pb-28">
      <PageHeader title="Verify identity" backHref="/home" />

      <div className="mx-auto max-w-lg px-4 py-4 sm:px-6">
        <section className="rv-balance v7-hero mb-4">
          <Orb/><div className="text-xs">Current tier · {data.country}</div>
          <h2 className="mt-2 text-2xl font-bold">{data.tierLabel}</h2>
          <small>{progress}% complete</small>
        </section>
        <div className="mb-4"><MenuPanel title="Verification steps" items={[
          ["01 Personal details","Name and date of birth","/kyc/personal-information","contact"],
          ...(data.country==="NG"?[
            ["02 Identity check","BVN or NIN","/kyc/bvn","badge-check"] as [string,string,string,"contact"|"badge-check"],
            ["03 Government document","Choose identification","/kyc/document","contact"] as [string,string,string,"contact"|"badge-check"]
          ]:[])
        ]}/></div>
        <Link href="/kyc/status" className="mb-4 flex min-h-12 items-center justify-between rounded-2xl bg-white px-4 text-sm font-semibold text-indigo raviion-card-shadow">Status & appeals <span aria-hidden>›</span></Link>
        <p className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">Internal test only. Use synthetic details. Never enter a real identity number or upload a real document.</p>
        <CheckConsent checked={consent} change={setConsent}/>
        {notice && <p className="mb-4 rounded-xl bg-raviion-green/10 px-4 py-3 text-sm font-semibold text-raviion-green">{notice}</p>}
        {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}

        <div className="space-y-4">
          <div className="rounded-2xl border border-indigo/10 bg-white p-4">
            <h2 className="font-bold text-indigo">Tier 0 · Browse</h2>
            <p className="mt-1 text-sm text-indigo/60">Explore Raviion and manage your account. No verification needed.</p>
          </div>

          {data.requirements
            .sort((a, b) => a.tier - b.tier)
            .map((req) => (
              <div key={req.tier} className="rounded-2xl border border-indigo/10 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-bold text-indigo">
                    Tier {req.tier} · {req.label}
                  </h2>
                  <span className="shrink-0 rounded-full bg-indigo/5 px-2 py-1 text-xs font-semibold text-indigo">{req.satisfied ? "Verified" : "Locked"}</span>
                </div>

                {req.satisfied ? (
                  <p className="mt-2 text-sm text-raviion-green">Complete</p>
                ) : (
                  <div className="mt-3 space-y-4">
                    {req.missingGroups.map((group, gi) => (
                      <div key={gi}>
                        {group.methods.length > 1 && (
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo/40">Provide any one</p>
                        )}
                        <div className="space-y-2">
                          {group.methods.map((m) => (
                            <MethodRow
                              key={m.code}
                              method={m}
                              value={values[m.code] ?? ""}
                              enabled={consent && !busyMethod}
                              busy={busyMethod === m.code}
                              onChange={(v) => setValues((s) => ({ ...s, [m.code]: v }))}
                              onSubmit={() => verifyNumber(m.code)}
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
        </div>

        <div className="mt-6 rounded-3xl bg-indigo/5 p-5">
          <h3 className="font-bold text-indigo">Why we ask</h3>
          <p className="mt-1 text-sm text-indigo/60">
            Your identity checks help determine which services you may request. A test result never authorizes live financial activity.
          </p>
        </div>
      </div>
    </main>
  );
}

function MethodRow({
  method,
  value,
  enabled,
  busy,
  onChange,
  onSubmit,
}: {
  method: MethodOption;
  value: string;
  enabled: boolean;
  busy: boolean;
  onChange: (v: string) => void;
  onSubmit: () => void;
}) {
  // Number lookups (BVN/NIN/SSN/Aadhaar) verify inline; documents and biometrics
  // go to their dedicated capture flows.
  if (method.kind === "number_lookup") {
    return (
      <div className="flex items-center gap-2">
        <input
          value={value}
          inputMode="numeric"
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
          placeholder={NUMBER_HINT[method.code] ?? method.label}
          className="min-w-0 flex-1 rounded-xl border border-indigo/15 px-4 py-2.5 text-sm"
        />
        <button
          onClick={onSubmit}
          disabled={!enabled || busy || !value}
          className="shrink-0 rounded-xl bg-indigo px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {busy ? "…" : "Verify"}
        </button>
      </div>
    );
  }

  const href = method.kind === "biometric" ? "/kyc/identity-checks" : "/kyc/document";
  return (
    <Link
      href={href}
      className="flex items-center justify-between rounded-xl border border-indigo/15 px-4 py-3 text-sm font-semibold text-indigo"
    >
      <span>{method.label}</span>
      <span className="text-indigo/40">→</span>
    </Link>
  );
}
