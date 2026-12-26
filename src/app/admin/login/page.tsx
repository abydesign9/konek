"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code,setCode]=useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, code }),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Invalid email or password");
      return;
    }
    router.push("/admin/dashboard");
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 bg-background">
      <section className="w-full max-w-sm rounded-2xl bg-white p-5 raviion-card-shadow sm:p-7">
      <h1 className="mb-2 text-2xl font-bold text-indigo">Raviion Admin</h1>
      <p className="text-sm text-indigo/60 mb-8">Use your staff email, password and authenticator code.</p>
      <form onSubmit={submit} className="flex w-full flex-col gap-4">
        <input
          type="email"
          aria-label="Staff email" placeholder="Staff email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full rounded-xl border border-indigo/20 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green"
        />
        <input
          type="password"
          aria-label="Password" placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="w-full rounded-xl border border-indigo/20 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green"
        />
        <input aria-label="Authenticator code" placeholder="6-digit authenticator code" inputMode="numeric"
          autoComplete="one-time-code" pattern="[0-9]{6}" required maxLength={6} value={code}
          onChange={e=>setCode(e.target.value)} className="w-full rounded-xl border border-indigo/20 px-4 py-3 text-base"/>
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-indigo text-white py-3 font-semibold disabled:opacity-50"
        >
          {loading ? "Checking…" : "Enter"}
        </button>
      </form>
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </section>
    </main>
  );
}
