"use client";
import {usePathname} from "next/navigation";
import {accountFetch} from "@/components/AccountLink";

import { useEffect,useState } from "react";

export type Identity = {
  status: string;
  tier: number;
  validUntil?: string | null;
  bvnVerified: boolean;
  ninVerified: boolean;
  livenessVerified: boolean;
};

const states = {
  none: ["Get started", "Verify your identity", "Choose a verification method for your country. You can explore your account before completing this step."],
  verified: ["Current", "Identity verified", "Each service has its own approval process. Your identity check alone doesn’t activate payments or cards."],
  expired: ["Action needed", "Your approval expired", "New transactions that need identity approval are paused. Start a fresh check to restore eligibility."],
  renewing: ["In progress", "Finish your new check", "Your previous checks are on record. Complete the required steps again before starting a new transaction."],
  rejected: ["Declined", "We couldn’t approve your identity", "Trying another verification method won’t change this decision. Contact support if you think there’s a mistake."],
  pending: ["Submitted", "Your documents are in review", "We received your documents. You don’t need to submit them again. Check here for a decision."],
  manual_review: ["Under review", "A specialist needs to review your details", "New identity checks are paused while we review your information. Don’t send identity documents through chat."],
};
const primary = "block w-full rounded-xl bg-indigo px-4 py-3 text-center text-sm font-semibold text-white disabled:opacity-50";

export function IdentityCard({data}:{data:Identity}) {
  const prefix=usePathname().startsWith("/business-account/")?"/business-account":"";
  const [consent,setConsent] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const status = Object.hasOwn(states,data.status) ? data.status as keyof typeof states : "manual_review";
  const [fix,setFix]=useState<{document_type:string;rejection_reason:string;enabled:boolean}>();
  const resource=JSON.stringify([status]);
  const [lastResource,rememberResource]=useState(resource);
  if(lastResource!==resource){
    rememberResource(resource);
    setFix(undefined);
  }
  useEffect(()=>{
    const c=new AbortController();

    if(status==="pending")accountFetch("/api/kyc/documents",{cache:"no-store",signal:c.signal}).then(r=>r.json()).then(d=>{
      if(d.replacement&&!c.signal.aborted)setFix({...d.replacement,enabled:d.uploadEnabled});
    }).catch(()=>{});
    return ()=>c.abort();
  },[status]);
  const [tag,title,description] = fix?["Action needed","Replace your "+fix.document_type.replaceAll("_"," "),fix.rejection_reason]:states[status];
  const date = data.validUntil && new Date(data.validUntil);
  const current = status==="verified" && data.tier>0;
  async function renew() {
    if (!consent || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await accountFetch("/api/kyc/renew",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({consent,version:"identity-renewal-v1"})});
      if (!response.ok) {
        setError(response.status===409 ? "Your status has changed. Refresh this page." : "Renewal is unavailable. Please try later.");
        return;
      }
      window.location.assign(prefix+"/kyc");
    } catch {
      setError("We couldn’t confirm your request. Check your connection and refresh your status.");
    } finally { setBusy(false); }
  }
  return <section className="space-y-4 text-indigo">
    {fix&&(fix.enabled?<a className={primary} href={prefix+"/kyc/government-upload?type="+encodeURIComponent(fix.document_type)}>Upload replacement</a>:<p>Document uploads are paused. Your previous files are retained.</p>)}
    <div className="rounded-3xl bg-indigo p-6 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold uppercase tracking-widest text-white/80">Identity</span>
        <span className={`rounded-full px-3 py-1 font-semibold ${current?"bg-emerald-100 text-emerald-900":status==="rejected"?"bg-rose-100 text-rose-900":"bg-amber-100 text-amber-900"}`}>{tag}</span>
      </div>
      <h1 className="mt-5 font-heading text-2xl font-bold leading-tight">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-white/90">{description}</p>
      {date && Number.isFinite(date.getTime()) && (current || status==="expired") &&
        <p className="mt-4 border-t border-white/20 pt-3 text-xs">{current?"Valid until":"Expired on"} {date.toLocaleString("en-GB",{timeZone:"Africa/Lagos",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})} WAT</p>}
    </div>
    {current && <div className="rounded-2xl border border-indigo/10 bg-white p-5 text-sm">
      <h2 className="mb-2 font-bold">Current checks · Tier {data.tier}</h2>
      {([["BVN",data.bvnVerified],["NIN",data.ninVerified],["Liveness",data.livenessVerified]] as const).map(([name,ok])=>
        <p key={name} className="flex justify-between gap-4 border-t border-indigo/10 py-2"><span>{name}</span><span className={ok?"font-semibold text-emerald-800":"text-indigo/70"}>{ok?"Verified":"Not verified"}</span></p>)}
    </div>}
    {(status==="expired" || (current && !data.validUntil)) && <div className="space-y-4 rounded-2xl border border-indigo/10 bg-white p-5">
      <h2 className="font-bold">Start re-verification</h2>
      {current && <p className="text-sm">Your older approval has no recorded expiry. Restarting pauses restricted actions until you pass a fresh check.</p>}
      <label className="flex items-start gap-3 text-sm leading-relaxed">
        <input className="mt-1 h-4 w-4 shrink-0" type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>
        I agree to a new identity check. This replaces any unfinished document submission.
      </label>
      <button disabled={!consent || busy} onClick={renew} className={primary}>{busy?"Starting…":"Start a new check"}</button>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </div>}
    {["none","renewing","verified"].includes(status) && <a href={prefix+"/kyc"} className={primary}>{current?"View requirements":"Continue verification"}</a>}
    <div className="rounded-2xl border border-indigo/10 bg-white p-5">
      <h2 className="mb-3 text-sm font-bold">Account services</h2>
      <div className="flex flex-wrap justify-between gap-3 text-sm font-semibold underline underline-offset-4">
        {!prefix&&<><a href="/api/wallet/statement?currency=NGN" download>NGN statement</a>
        <a href="/api/wallet/statement?currency=USD" download>USD statement</a></>}
        <a href={prefix+"/support"}>Contact support</a>
      </div>
    </div>
  </section>;
}
