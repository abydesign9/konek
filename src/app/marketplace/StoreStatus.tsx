export default function StoreStatus({state}:{state:"paused"|"error"|"available"|"loading"}) {
  if (state==="loading") return <p role="status" className="mb-4 text-sm text-indigo">Checking plan availability…</p>;
  if (state==="available") return <p className="mb-4 text-sm text-indigo/70">Choose a destination and check that your phone supports eSIM before buying.</p>;
  return <section className="overflow-hidden rounded-3xl border border-indigo/10 bg-white text-indigo">
    <div className="relative overflow-hidden bg-indigo p-6 text-white">
      <svg aria-hidden="true" viewBox="0 0 160 160" className="absolute -right-8 -top-5 h-44 w-44 opacity-20" fill="none" stroke="currentColor" strokeWidth="1.3">
        <circle cx="80" cy="80" r="67"/><ellipse cx="80" cy="80" rx="32" ry="67"/><path d="M13 80h134M23 46q57 25 114 0M23 114q57-25 114 0M80 13v134"/></svg>
      <span className="relative inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium"><span className="h-2 w-2 rounded-full bg-gold"/>Travel data</span>
      <h2 className="relative mt-5 max-w-xs font-heading text-2xl font-bold">{state==="paused"?"New plans are paused":"We couldn’t load plans"}</h2>
      <p className="relative mt-2 max-w-xs text-sm leading-6 text-white/90">{state==="paused"?"You can still view your eSIMs and check orders you’ve already placed.":"Check your connection and try again. If you placed an order, check its status before buying again."}</p>
    </div>
    <div className="space-y-4 p-5">
      <a className="flex items-center justify-between rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white" href="/esim">View my eSIMs <span aria-hidden="true">→</span></a>
      {state==="error" && <button className="w-full text-sm font-semibold underline" onClick={()=>window.location.reload()}>Try again</button>}
      <p className="text-center text-xs leading-5 text-indigo/70">Waiting for an activation? Keep your order reference handy and avoid placing a second order.</p>
    </div>
  </section>;
}
