"use client";
import {accountFetch} from "@/components/AccountLink";

import { useEffect, useState } from "react";
import Link from "@/components/AccountLink";
import { PageHeader } from "@/components/PageHeader";

interface SubmissionResponse {
  tier?: number;
  status?: string;
  error?: string;
}

export default function KycReviewPage() {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [summary,setSummary]=useState<string[][]>();
  useEffect(()=>{
    let active=true;
    Promise.all(["/api/profile","/api/kyc/status","/api/kyc/documents"].map(async url=>{
      const r=await accountFetch(url,{cache:"no-store"});
      if(!r.ok)throw Error();
      return r.json();
    })).then(([profile,status,docs])=>{
      if(active)setSummary([
        ["Name",profile.full_name||"Not provided","/kyc/personal-information"],
        ["Identity check",status.bvnVerified?"BVN verified":status.ninVerified?"NIN verified":"Not confirmed","/kyc"],
        ["Document",docs.document?docs.document.document_type.replace(/_/g," ")+" · "+docs.document.status:"Not uploaded","/kyc/document"],
        ["Face check",status.livenessVerified?"Verified":"Not confirmed","/kyc/identity-checks"]
      ]);
    }).catch(()=>{if(active)setError("Could not load verification details. Please reload before submitting.")});
    return ()=>{active=false};
  },[]);
  async function submitKyc() {
    setSubmitting(true);
    setError(null);

    try {
      const response = await accountFetch("/api/kyc/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data: SubmissionResponse = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        setError(
          data.error ??
            "Could not submit your verification for review."
        );
        return;
      }

      if (
        data.status !== "pending" &&
        Number(data.tier ?? 0) < 2
      ) {
        setError(
          "Your verification could not be placed under review."
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setError(
        "Could not connect to the verification service. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <main className="min-h-screen bg-background">
        <PageHeader
          title="Verification Submitted"
          backHref="/kyc"
        />

        <div className="mx-auto max-w-lg px-4 py-4 sm:px-6">
          <div className="rounded-2xl bg-white border border-gold/30 p-6">
            <div className="text-5xl mb-4">
              🟡
            </div>

            <h1 className="text-xl font-bold text-indigo mb-3">
              Pending Review
            </h1>

            <p className="text-sm text-indigo/60 mb-6">
              Your Tier 2 verification request has been submitted.
              Features that require Tier 2 will remain locked until
              the compliance review is completed.
            </p>

            <Link
              href="/kyc/status"
              className="block rounded-xl bg-indigo text-white text-center py-3 font-semibold"
            >
              View Verification Status
            </Link>

            <Link
              href="/home"
              className="block text-center text-sm text-indigo mt-4"
            >
              Return Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <PageHeader
        title="Review your details"
        backHref="/kyc/identity-checks"
      />

      <div className="mx-auto max-w-lg px-4 py-4 sm:px-6">
        <div className="mb-6">
          <p className="text-sm text-indigo/60 mb-3">
            Step 7 of 7
          </p>

          <div className="h-2 rounded-full bg-indigo/10">
            <div className="h-2 w-full rounded-full bg-indigo" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-indigo/10 p-6">

          <h1 className="text-xl font-bold text-indigo mb-2">
            Verification details
          </h1>

          <p className="text-sm text-indigo/60 mb-6">
            Confirm that the required verification information has
            been provided before submitting your Tier 2 request.
          </p>

          <div className="mb-6">
            {summary?.map(([label,value,href])=><Link key={label} href={href} className="flex justify-between gap-3 border-b py-4 text-sm">
              <span>{label}</span><strong className="break-words text-right">{value}</strong>
            </Link>)}
          </div>
          {error && (
            <p className="mb-4 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={submitKyc}
            disabled={submitting||!summary}
            className="w-full rounded-xl bg-indigo text-white py-3 font-semibold disabled:opacity-50"
          >
            {submitting
              ? "Submitting..."
              : "Submit for Review"}
          </button>
        </div>
      </div>
    </main>
  );
}
