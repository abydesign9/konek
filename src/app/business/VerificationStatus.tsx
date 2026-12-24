import Link from "next/link";

export default function VerificationStatus({name,status}:{name:string;status:string}) {
  const pending=status==="pending";
  const title=pending?"Application under review":status==="rejected"?"Application declined":status==="suspended"?"Business access paused":"Verification unavailable";
  const description=pending?"We have your registration details. You don’t need to submit another application.":status==="rejected"?"Contact support to review the decision before making any changes.":"Contact support to check what’s needed to restore access.";
  return <section aria-label="Business verification" className="mx-auto max-w-lg rounded-3xl border border-indigo/10 bg-white p-6 text-indigo shadow-sm">
    <p className="mb-5 break-words text-sm font-semibold">{name}</p>
    <div className="rounded-2xl bg-ivory p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-indigo/60">Business verification</p>
      <h1 className="mt-2 font-heading text-xl font-bold">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-indigo/80">{description}</p>
    </div>
    <ol className="my-5 space-y-4 text-sm">
      {["Registration submitted",pending?"Company checks in progress":"Company checks require attention","Product approvals"].map((label,i)=>
        <li key={label} className="flex items-center gap-3">
          <span className={"flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold "+(i===0?"bg-emerald-100 text-emerald-800":i===1?"bg-amber-100 text-amber-900":"bg-indigo/5 text-indigo/60")}>{i===0?"✓":i+1}</span>
          {label}
        </li>)}
    </ol>
    <p className="mb-5 text-xs leading-5 text-indigo/70">New payments and distributions are unavailable. Each product needs its own approval.</p>
    <Link href="/support" className="block rounded-xl bg-indigo p-3 text-center text-sm font-semibold text-white">Contact support</Link>
  </section>;
}
