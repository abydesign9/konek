"use client";

import { usePathname } from "next/navigation";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const path=usePathname();
  const home=path.startsWith("/admin")?"/admin/dashboard":path.startsWith("/business/")?"/business":"/home";
  return (
    <main className="min-h-screen bg-background px-6 py-8 flex flex-col items-center justify-center text-center">
      <h1 className="font-heading text-xl font-bold text-indigo mb-2">Something went wrong</h1>
      <p className="text-sm text-indigo/60 mb-8 max-w-xs">
        We couldn’t load this page. If you just submitted a payment, check its status before trying again.
      </p>
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="rounded-xl bg-indigo text-white font-semibold px-6 py-3"
        >
          Try again
        </button>
        <a href={home} className="rounded-xl border border-indigo/20 text-indigo font-semibold px-6 py-3">
          Back to home
        </a>
      </div>
    </main>
  );
}
