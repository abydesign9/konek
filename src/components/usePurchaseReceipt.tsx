"use client";
import { receiptOutcome } from "@/lib/purchases/receiptOutcome";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { redirectIfKycGate } from "@/lib/kyc/gateRedirect";

type Previous={txnId:string;canRepeat:boolean};
export function usePurchaseReceipt() {
  const router=useRouter();
  const [previous,setPrevious]=useState<Previous>();
  const repeatOf=useRef<string>();
  function repeat(){repeatOf.current=previous?.txnId;setPrevious(undefined);setUncertain(false);submitting.current=false;}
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
        body:JSON.stringify({...input,repeatOf:repeatOf.current,idempotencyKey:crypto.randomUUID()}),signal:controller.signal});
      const data=await res.json();
      if(redirectIfKycGate(res,data)) return;
      if(res.status===409 && data?.code==="existing_payment"){
        setPrevious(data);setUncertain(true);return;
      }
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
  return {send,loading,uncertain,previous,repeat};
}

export function CheckPurchase({previous,repeat}:{previous?:Previous;repeat?:()=>void}) {
  return <main className="flex min-h-screen items-center justify-center bg-background px-6">
    <section className="max-w-sm space-y-4 rounded-3xl border border-indigo/10 bg-white p-6 text-indigo">
      <h1 className="font-heading text-xl font-bold">Check your payment</h1>
      <p role="status">{previous?(previous.canRepeat?"A similar payment was delivered recently. Review it before paying again.":"An earlier order is still open. We haven’t sent another payment."):"We couldn’t confirm this order. Check your payments across devices before paying again."}</p>
      <a className="block rounded-xl bg-indigo p-3 text-center font-semibold text-white" href={previous?"/wallet/receipt/"+previous.txnId:"/wallet/recovery"}>{previous?"View earlier receipt":"Find a payment"}</a>
      {previous?.canRepeat && <button className="min-h-12 w-full underline" onClick={repeat}>Review a separate payment</button>}
      <a className="block text-center underline" href="/support">Contact support</a>
    </section>
  </main>;
}
