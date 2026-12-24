"use client";
import { receiptOutcome } from "@/lib/purchases/receiptOutcome";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { redirectIfKycGate } from "@/lib/kyc/gateRedirect";

export function usePurchaseReceipt() {
  const router=useRouter();
  const submitting=useRef(false);
  const [loading,setLoading]=useState(false);
  const [uncertain,setUncertain]=useState(false);
  async function send(input:Record<string,unknown>,onRejected:(message:string)=>void) {
    if(submitting.current) return;
    submitting.current=true;
    setLoading(true);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),30000);
    try {
      const res=await fetch("/api/purchases",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...input,idempotencyKey:crypto.randomUUID()}),signal:controller.signal});
      const data=await res.json();
      if(redirectIfKycGate(res,data)) return;
      const result=receiptOutcome(res.status,data);
      if(result.kind==="receipt") {
        router.replace(result.href);
        return;
      }
      if(result.kind==="rejected") {
        submitting.current=false;
        onRejected(result.message);
        return;
      }
      setUncertain(true);
    } catch {
      setUncertain(true);
    } finally { clearTimeout(timer);setLoading(false); }
  }
  return {send,loading,uncertain};
}

export function CheckPurchase() {
  return <main className="flex min-h-screen items-center justify-center bg-background px-6">
    <section className="max-w-sm space-y-4 rounded-3xl border border-indigo/10 bg-white p-6 text-indigo">
      <h1 className="font-heading text-xl font-bold">Check your payment</h1>
      <p role="status">We couldn’t confirm this order. Check your wallet history before paying again. If it’s missing, contact support.</p>
      <a className="block rounded-xl bg-indigo p-3 text-center font-semibold text-white" href="/wallet">Check wallet history</a>
      <a className="block text-center underline" href="/support">Contact support</a>
    </section>
  </main>;
}
