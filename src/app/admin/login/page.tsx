"use client";

import { useState } from "react";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [code,setCode]=useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, code }),
      });
      if (!res.ok) {
        setCode("");
        if (res.status === 429) setError("Too many attempts. Wait 15 minutes before trying again.");
        else if (res.status === 401) setError("Check your staff email and Raviion password, then enter a fresh code. See sign-in help below if you haven’t set up an authenticator.");
        else setError("Admin sign-in is unavailable. Ask your operator to check the staff database and authentication settings.");
        return;
      }
      window.location.replace("/admin/dashboard");
    } catch {
      setError("Could not reach Raviion. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 bg-background">
      <section className="w-full max-w-sm rounded-2xl bg-white p-5 raviion-card-shadow sm:p-7">
      <h1 className="mb-2 text-2xl font-bold text-indigo">Raviion Admin</h1>
      <p className="text-sm text-indigo/60 mb-8">Use your staff email and Raviion account password, then enter a fresh code from your authenticator app.</p>
      <form onSubmit={submit} className="flex w-full flex-col gap-4">
        <input
          type="email" autoComplete="username"
          aria-label="Staff email" placeholder="Staff email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full rounded-xl border border-indigo/20 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green"
        />
        <input
          type="password" autoComplete="current-password"
          aria-label="Password" placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="w-full rounded-xl border border-indigo/20 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green"
        />
        <input aria-label="Authenticator code" placeholder="6-digit authenticator code" inputMode="numeric"
          autoComplete="one-time-code" pattern="[0-9]{6}" required value={code}
          onChange={e=>setCode(e.target.value.replace(/\s/g,"").slice(0,6))} className="w-full rounded-xl border border-indigo/20 px-4 py-3 text-base"/>
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-indigo text-white py-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Checking…" : "Sign in"}
        </button>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
      <details className="mt-5 border-t pt-4 text-sm leading-6 text-indigo">
        <summary className="cursor-pointer font-semibold">Need help signing in?</summary>
        <p className="mt-2"><strong>First time?</strong> Ask your Raviion operator to verify your staff access and set up a Raviion QR code with you. Scan it in your authenticator app.</p>
        <p className="mt-2"><strong>Already set up?</strong> Choose Raviion in the app. Use a new six-digit code each time. Your transaction PIN and email codes won’t work here.</p>
        <p className="mt-2"><strong>Lost your device?</strong> Contact your operator for identity verification. Never send anyone your password, QR code or login code.</p>
      </details>
      </section>
    </main>
  );
}
