"use client";
import {accountFetch} from "@/components/AccountLink";

import { useState } from "react";
import Link from "@/components/AccountLink";
import { PageHeader } from "@/components/PageHeader";
import { CheckConsent } from "../CheckConsent";

export default function IdentityChecksPage() {
  const [checking,setChecking] = useState(false);
  const [consent,setConsent] = useState(false);
  const [complete,setComplete] = useState(false);
  const [error,setError] = useState("");
  async function runCheck() {
    if (checking || !consent) return;
    setChecking(true);
    setError("");
    try {
      const response = await accountFetch("/api/kyc/liveness", {method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({consent,version:"identity-check-v1",fixture:true})});
      const result = await response.json();
      if (!response.ok || result.status!=="verified" || result.livenessVerified!==true) {
        setError(result.error ?? "The check was not confirmed. Review your status before trying again.");
        return;
      }
      setComplete(true);
    } catch {
      setError("We couldn’t confirm the result. Check your status before trying again.");
    } finally { setChecking(false); }
  }
  return <main className="min-h-screen bg-background">
    <PageHeader title="Identity checks" backHref="/kyc"/>
    <div className="mx-auto max-w-lg px-4 py-4 sm:px-6">
      <div className="space-y-5 rounded-3xl border border-indigo/10 bg-white p-6 text-indigo">
        <p className="text-xs font-semibold uppercase tracking-widest">Step 6 of 7 · Test only</p>
        <h1 className="font-heading text-2xl font-bold">{complete?"Simulated check passed":"Check your identity"}</h1>
        {complete ? <p className="text-sm">Your test result is on record. Each service requires separate approval.</p> : <>
          <p className="text-sm leading-relaxed">Complete your identity number check first. This simulation uses a test reference. No camera or real biometric data is needed.</p>
          <CheckConsent checked={consent} change={setConsent}/>
          <button onClick={runCheck} disabled={!consent || checking} className="w-full rounded-xl bg-indigo py-3 font-semibold text-white disabled:opacity-50">
            {checking?"Checking…":"Run simulated check"}
          </button>
          {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        </>}
        <Link href="/kyc/review" className="v7-custom">Review your details</Link>
        <Link href="/kyc/status" className="block text-center text-sm font-semibold underline">View verification status</Link>
      </div>
    </div>
  </main>;
}
