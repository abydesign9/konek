import Link from "next/link";

export function Unavailable({label}:{label:string}){
 return <section className="rounded-2xl bg-hover-tint p-4 text-indigo" aria-label={label}>
  <p className="text-xs font-semibold uppercase tracking-widest">Service status</p>
  <h2 className="mt-3 text-2xl font-bold">Coming soon</h2>
  <p className="mt-2 text-sm">This service is unavailable for this business. No payment or application has started.</p>
  <div className="my-5 rounded-2xl border bg-white px-6 py-10 text-center">
   <svg viewBox="0 0 24 24" className="mx-auto mb-4 h-12 w-12 rounded-2xl bg-hover-tint p-3 text-indigo" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>
   </svg>
   <strong>Your existing records remain available.</strong>
  </div>
  <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 text-center text-sm font-semibold">
    <Link className="rounded-xl bg-indigo p-3 text-white" href="/business#activity">View activity</Link>
    <Link className="rounded-xl border bg-white p-3" href="/business-account/support">Business support</Link>
  </div>
 </section>;
}
