import Link from "next/link";
import {FeaturePreview} from "@/components/ComingSoon";
export default function StoreStatus({state}:{state:"paused"|"error"|"available"|"loading"}) {
  if (state==="loading") return <p role="status" className="mb-4 text-sm text-indigo">Checking plan availability…</p>;
  if (state==="available") return <p className="mb-4 text-sm text-indigo/70">Choose a destination and check that your phone supports eSIM before buying.</p>;
  return <section className="overflow-hidden rounded-3xl border border-indigo/10 bg-white text-indigo">
    <div className="relative overflow-hidden bg-indigo p-6 text-white">
      <svg aria-hidden="true" viewBox="0 0 160 160" className="absolute -right-8 -top-5 h-44 w-44 opacity-20" fill="none" stroke="currentColor" strokeWidth="1.3">
        <circle cx="80" cy="80" r="67"/><ellipse cx="80" cy="80" rx="32" ry="67"/><path d="M13 80h134M23 46q57 25 114 0M23 114q57-25 114 0M80 13v134"/></svg>
      <span className="relative inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium"><span className="h-2 w-2 rounded-full bg-gold"/>Travel data</span>
      <h2 className="relative mt-5 max-w-xs font-heading text-2xl font-bold">{state==="paused"?"Travel plans · Coming soon":"We couldn’t load plans"}</h2>
      <p className="relative mt-2 max-w-xs text-sm leading-6 text-white/90">{state==="paused"?"Explore what your plan will include or open a previous order.":"Check your connection and try again. If you placed an order, check its status before buying again."}</p>
    </div>
    <div className="space-y-4 p-5">
      {state==="paused"&&<>
        <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">{["Local","Regional","Global"].map(name=><span key={name} className="rounded-xl bg-indigo/5 py-3">{name}</span>)}</div>
        <FeaturePreview kind="plan" open soon={false}/>
        <details className="rv-panel"><summary className="cursor-pointer font-semibold">Check your device</summary><p className="mt-3 text-sm">Look for Add eSIM under your mobile network settings. Check with your carrier that the phone is unlocked before choosing a plan.</p></details>
      </>}
      <Link className="flex items-center justify-between rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white" href="/esim">View my eSIMs <span aria-hidden="true">→</span></Link>
      {state==="error" && <button className="w-full text-sm font-semibold underline" onClick={()=>window.location.reload()}>Try again</button>}
      {state==="error"&&<p className="text-center text-xs leading-5 text-indigo/70">Waiting for an activation? Keep your order reference handy and avoid placing a second order.</p>}
    </div>
  </section>;
}
