"use client";
import {use as useRequestValue} from "react";
import {accountFetch} from "@/components/AccountLink";

import { useState } from "react";
import { CheckConsent } from "../CheckConsent";
import Link from "@/components/AccountLink";
import { PageHeader } from "@/components/PageHeader";

interface IdentityResponse {
  tier?: number;
  status?: string;
  bvnVerified?: boolean;
  ninVerified?: boolean;
  error?: string;
}

export default function BvnVerificationPage({searchParams: searchParamsPromise}:{searchParams: Promise<{method?:string}>}) {
  const searchParams = useRequestValue(searchParamsPromise);
  const method=searchParams.method==="nin"?"nin":"bvn";
  return <IdentityNumber key={method} method={method}/>;
}
function IdentityNumber({method}:{method:"nin"|"bvn"}){
  const label=method.toUpperCase();
  const [consent,setConsent] = useState(false);
  const [bvn, setBvn] = useState("");
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");


  async function verifyBvn() {
    setError("");

    if (!/^\d{11}$/.test(bvn)) {
      setError("Identity number must contain exactly 11 digits");
      return;
    }

    setLoading(true);

    try {
      const res = await accountFetch("/api/kyc/identity", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          consent, version:"identity-check-v1",
          type: method,
          value: bvn,
        }),
      });

      const data: IdentityResponse = await res
        .json()
        .catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? "Identity verification failed");
        return;
      }

      const identityVerified =
        (method==="bvn"?data.bvnVerified:data.ninVerified) === true;

      if (!identityVerified) {
        setError(
          "The verification provider did not confirm this number. Please try again."
        );
        return;
      }

      setVerified(true);
    } catch {
      setError(
        "Could not connect to the verification service. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-background">
      <PageHeader
        title="Bank verification"
        backHref="/kyc"
      />

      <div className="mx-auto max-w-lg px-4 py-4 sm:px-6">
        <div className="mb-6">
          <p className="text-sm text-indigo/60 mb-3">
            Step 3 of 7
          </p>

          <div className="h-2 rounded-full bg-indigo/10">
            <div className="h-2 w-[42.86%] rounded-full bg-indigo" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-indigo/10 p-6">
          {!verified ? (
            <>
              <div className="mb-4 flex gap-3">
                {["bvn","nin"].map(m=><Link key={m} onClick={e=>{if(loading)e.preventDefault()}} aria-current={m===method?"page":undefined} className="v7-custom aria-[current=page]:border-indigo" href={"/kyc/bvn?method="+m}>{m.toUpperCase()}</Link>)}
              </div>
              <p className="text-sm text-indigo/60 mb-4">
                This internal check uses synthetic details only.
              </p>

              {/* CBN / fraud reassurance (Plug.ng-style) */}
              <div className="mb-6 flex items-start gap-2 rounded-xl border border-gold/30 bg-gold/10 px-3.5 py-3 text-xs text-indigo/70">
                <span className="mt-0.5 shrink-0 text-sm">ⓘ</span>
                <span>
                  Never enter a real BVN or NIN. Use a synthetic 11-digit test number.
                </span>
              </div>

              <label className="block text-sm font-semibold text-indigo mb-2">
                {label} number
              </label>

              <input
                value={bvn}
                onChange={(e) =>
                  setBvn(e.target.value.replace(/\D/g, ""))
                }
                maxLength={11}
                inputMode="numeric"
                autoComplete="off"
                placeholder="11-digit test number"
                className="w-full rounded-xl border border-indigo/20 px-4 py-3 mb-4 outline-none"
              />

              <CheckConsent checked={consent} change={setConsent}/>
              <Link href="/kyc/status" className="mb-4 block text-sm text-indigo underline">Check your status or renew</Link>
              {error && (
                <p className="text-sm text-red-600 mb-4">
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={verifyBvn}
                disabled={!consent || loading || bvn.length !== 11}
                className="w-full rounded-xl bg-indigo text-white py-3 font-semibold disabled:opacity-50"
              >
                {loading ? "Verifying..." : "Verify "+label}
              </button>
            </>
          ) : (
            <>
              <div className="text-5xl mb-4">
                ✅
              </div>

              <h1 className="text-xl font-bold text-indigo mb-2">
                {label} verified
              </h1>

              <p className="text-sm text-indigo/60 mb-6">
                Test check complete. Each product has separate eligibility requirements.
              </p>

              <Link
                href="/wallet"
                className="block w-full rounded-xl bg-raviion-green text-white text-center py-3 font-semibold"
              >
                Continue to Wallet
              </Link>

              <Link
                href="/kyc/document"
                className="block text-center text-sm text-indigo mt-4"
              >
                Continue KYC Verification
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
