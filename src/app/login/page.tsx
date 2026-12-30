"use client";
import {useRetryDelay} from "@/lib/useRetryDelay";

import { Suspense, useState } from "react";
import {businessPath} from "@/lib/business/workspaceClient";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {PortalStory} from "@/components/PortalStory";
import { AuthStory } from "@/components/AuthStory";

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const portal = usePathname()==="/business-login" || Boolean(businessPath(params.get("next")));
  const referralCode = portal?null:params.get("ref");

  const connect=portal&&params.get("profile")==="existing";
  const [challenge,setChallenge] = useState(false);
  const [code,setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {seconds,delay}=useRetryDelay();
  const [loading, setLoading] = useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    if(loading||seconds)return;
    setError(null);
    setLoading(true);
    try{
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product:portal?"business":"personal", email, password, code }),
    });
    delay(res);
    if (res.status===202) { setChallenge(true); return; }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(portal&&data.code==="programme_unavailable"?"Business sign-in codes are temporarily unavailable. Try again later.":data.error ?? "Something went wrong");
      return;
    }
    router.push(portal?(params.get("next")==="/business-account/support"?"/business/support":businessPath(params.get("next"))??"/business"):(params.get("next")==="/support?business=sales"?"/support?business=sales":"/home"));
    router.refresh();
    }catch{setError("Connection interrupted. Check your connection and try again.");}finally{setLoading(false);}
  }

  return (
    <main className={portal?"rv-access rv-business-entry":"min-h-screen bg-background md:grid md:grid-cols-[1.1fr_1fr]"}>
      {/* Brand panel */}
      {portal?<PortalStory/>:<AuthStory />}

      {/* Form panel */}
      <section className="flex min-h-screen flex-col items-center justify-start px-6 py-9 md:justify-center md:min-h-0">
        <div className="w-full max-w-sm">
          {portal?<p className="rv-access-label">Business sign in</p>:<><Link className="mb-4 block text-center text-sm font-semibold text-indigo md:hidden" href="/">← Back</Link>
          <Link href="/" className="mb-10 flex items-center gap-2 md:hidden">
            <Image src="/brand/raviion-v7.svg" alt="raviion logo" width={30} height={37} className="mix-blend-multiply" />
            <span className="font-heading text-xl font-bold text-indigo">raviion</span>
          </Link></>}

          <h2 className="mb-1.5 font-heading text-2xl font-bold text-indigo">{portal&&challenge?"Confirm it’s you":connect?"Connect an existing profile":"Welcome back"}</h2>
          <p className="mb-8 text-sm text-indigo/60">{portal?challenge?"Check your email for a sign-in code.":connect?"Use your existing business or invitation email. Your personal wallet stays separate.":"Sign in to your Ravion Business workspace.":"Log in with your email and password."}</p>

          {referralCode && (
            <p className="mb-6 rounded-xl border border-raviion-green/20 bg-raviion-green/10 px-4 py-3 text-sm font-semibold text-raviion-green">
              Invited with code {referralCode} — you both earn coins on your first purchase.
            </p>
          )}

          <form onSubmit={login} className="flex flex-col gap-3">
            <label className="text-sm font-semibold text-indigo/70" htmlFor="email">
              {portal?"Work email":"Email"}
            </label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {setEmail(e.target.value);setChallenge(false);setCode("");}}
              required
              className="w-full rounded-xl border border-indigo/20 bg-white px-4 py-3.5 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green"
            />
            <label className="text-sm font-semibold text-indigo/70" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-xl border border-indigo/20 bg-white px-4 py-3.5 pr-12 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-indigo/50 active:scale-95"
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                    <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.4 5.2A9.5 9.5 0 0112 5c5 0 9 4.5 9 7 0 1-1 2.6-2.7 4M6.1 6.1C4 7.4 3 9.2 3 10c0 2 3 6 8 6a9 9 0 002.9-.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            {challenge && <label className="text-sm text-indigo">Enter the six-digit code sent to your email
              <input value={code} onChange={e=>setCode(e.target.value)} className="mt-2 w-full rounded-xl border p-3" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/>
              <button type="button" className="mt-2 underline" onClick={()=>{setChallenge(false);setCode("");}}>Start again</button>
            </label>}
            <button
              type="submit"
              disabled={loading||seconds>0}
              className="mt-2 w-full rounded-xl bg-indigo py-3.5 font-semibold text-white transition-colors hover:bg-indigo/90 disabled:opacity-50"
            >
              {seconds ? "Try again in "+seconds+"s" : loading ? "Signing in…" : challenge?"Verify code":connect?"Confirm identity":"Sign in"}
            </button>
          </form>

          {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}

          <div className="mt-4 flex items-center justify-between text-sm font-semibold text-indigo">
            <Link href={portal?"/business-recover":"/recover"}>Forgot password?</Link>
            <Link href={portal?"/business-signup":referralCode ? `/signup?ref=${encodeURIComponent(referralCode)}` : "/signup"}>{portal?"Create a business account":"Create account"}</Link>
          </div>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}
