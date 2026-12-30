"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import {PortalStory} from "@/components/PortalStory";
import { AuthStory } from "@/components/AuthStory";

import { Availability, SaveKey } from "./PersonalAccess";
import { legalVersion } from "@/lib/auth/intake";

const MIN_PASSWORD_LENGTH = 8;

function Signup() {
  const router = useRouter();
  const params = useSearchParams();
  const portal = usePathname()==="/business-signup" || params.get("next")==="/business";
  const referralCode = portal?null:params.get("ref");

  const [residence,setResidence] = useState("");
  const [intendedUse,setUse] = useState("");
  const [adult,setAdult] = useState(false);
  const [marketing,setMarketing] = useState(false);
  const [key,setKey] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const intake = { residence,intendedUse,adult,marketing,agreed,termsVersion:legalVersion,privacyVersion:legalVersion };
  const [step, setStep] = useState<"details" | "verify">("details");
  const [code, setCode] = useState("");

  // Step 1: validate details, then email a verification code before creating anything.
  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    if(loading)return;
    setError(null);
    if (!agreed || !adult) {
      setError("Confirm your age and accept the terms to continue.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setLoading(true);
    try{
    const res = await fetch("/api/auth/email-otp/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product:portal?"business":"personal", email, intake }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(portal&&data.code==="programme_unavailable"?"Business email verification is temporarily unavailable. No account was created.":data.error ?? "Couldn't send the code — try again");
      return;
    }
    setStep("verify");
    }catch{setError("Connection interrupted. Check your email before requesting another code.");}finally{setLoading(false);}
  }

  // Step 2: verify the code + create the account.
  async function createAccount(e: React.FormEvent) {
    e.preventDefault();
    if(loading)return;
    setError(null);
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setLoading(true);
    try{
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product:portal?"business":"personal", fullName, email, password, code, referralCode, intake }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong");
      return;
    }
    setKey((await res.json()).key);
    setPassword("");
    setCode("");
    }catch{setError("Connection interrupted. Try signing in before starting again.");}finally{setLoading(false);}
  }

  return (
    <main className={portal?"rv-access rv-business-entry":"min-h-screen bg-background md:grid md:grid-cols-[1.1fr_1fr]"}>
      {/* Brand panel */}
      {portal?<PortalStory/>:<AuthStory />}

      {/* Form panel */}
      <section className="flex min-h-screen flex-col items-center justify-start px-6 py-9 md:justify-center md:min-h-0">
        <div className="w-full max-w-sm">
          {portal?<p className="rv-access-label">Business registration</p>:<><Link className="mb-4 block text-center text-sm font-semibold text-indigo md:hidden" href="/">← Back</Link>
          <Link href="/" className="mb-10 flex items-center gap-2 md:hidden">
            <Image src="/brand/raviion-v7.svg" alt="Raviion logo" width={30} height={37} className="mix-blend-multiply" />
            <span className="font-heading text-xl font-bold text-indigo">Raviion</span>
          </Link></>}

          {key ? <SaveKey value={key} done={()=>{router.replace(portal?"/business-account/settings/pin":"/settings/pin?next=/home");router.refresh();}}/> :
          !residence && portal ? <section className="space-y-5 text-indigo">
            <h1 className="font-heading text-3xl font-bold">Open a business account</h1>
            <p>Register with a work email dedicated to your business. You can apply with your CAC certificate or start a new registration.</p>
            <p className="rounded-xl bg-indigo/5 p-4 text-sm">Available to business owners in Nigeria aged 18 or over. If you also use Raviion Personal, use a different email here.</p>
            <button className="w-full rounded-xl bg-indigo p-4 font-semibold text-white" type="button" onClick={()=>{setResidence("NG");setUse("payments");}}>I live in Nigeria · Continue</button>
            <Link className="block text-center font-semibold underline" href="/business-login?profile=existing">Connect an existing profile</Link>
          </section> : !residence ? <Availability onContinue={(country,use)=>{setResidence(country);setUse(use);}}/> : <>
          <button type="button" className="mb-4 text-sm text-indigo underline" disabled={loading} onClick={()=>{setResidence("");setStep("details");setCode("");setError(null);}}>{portal?"Back to eligibility":"Change country or interest"}</button>
          <h2 className="mb-1.5 font-heading text-2xl font-bold text-indigo">{portal?step==="verify"?"Verify your email":"Create your business login":"Create your personal account"}</h2>
          <p className="mb-8 text-sm text-indigo/60">{portal?step==="verify"?"Use the latest code to finish setting up your business login.":"Use your legal name and a dedicated work email.":"We’ll verify your email. Use a different address from your business login."}</p>

          {referralCode && (
            <p className="mb-6 rounded-xl border border-raviion-green/20 bg-raviion-green/10 px-4 py-3 text-sm font-semibold text-raviion-green">
              Invited with code {referralCode} — enjoy a 50-coin welcome on your first purchase.
            </p>
          )}

          <form onSubmit={step === "details" ? sendCode : createAccount} className="flex flex-col gap-3">
            {step === "details" && (
            <>
            <label className="text-sm font-semibold text-indigo/70" htmlFor="fullName">
              Full name
            </label>
            <input
              id="fullName"
              type="text"
              placeholder="Ada Obi"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full rounded-xl border border-indigo/20 bg-white px-4 py-3.5 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green"
            />

            <label className="mt-2 text-sm font-semibold text-indigo/70" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-xl border border-indigo/20 bg-white px-4 py-3.5 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green"
            />

            <label className="mt-2 text-sm font-semibold text-indigo/70" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={MIN_PASSWORD_LENGTH}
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
            {password.length > 0 && password.length < MIN_PASSWORD_LENGTH && (
              <p className="text-xs text-gold">{MIN_PASSWORD_LENGTH - password.length} more character(s) needed</p>
            )}

            <label className="flex gap-2 text-sm text-indigo"><input type="checkbox" checked={adult} required onChange={e=>setAdult(e.target.checked)}/>I am at least 18 years old.</label>
            <label className="flex gap-2 text-sm text-indigo"><input type="checkbox" checked={marketing} onChange={e=>setMarketing(e.target.checked)}/>Send me product news (optional).</label>
            <label className="mt-2 flex items-start gap-2.5 text-xs leading-relaxed text-indigo/60">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-indigo/30 text-raviion-green focus:ring-raviion-green"
              />
              <span>
                I agree to Raviion&rsquo;s{" "}
                <Link href="/terms" className="text-indigo underline">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="text-indigo underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            </>
            )}

            {step === "verify" && (
              <>
                <p className="text-sm text-indigo/70">
                  We sent a 6-digit code to <span className="font-semibold text-indigo">{email}</span>. Enter it to
                  finish creating your account.
                </p>
                <input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  required
                  className="w-full rounded-xl border border-indigo/20 bg-white px-4 py-3.5 text-center text-2xl font-bold tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-raviion-green"
                />
                <div className="flex items-center justify-between text-xs">
                  <button type="button" onClick={() => { setStep("details"); setCode(""); setError(null); }} className="text-indigo underline">
                    Change email
                  </button>
                  <button type="button" onClick={(e) => sendCode(e as unknown as React.FormEvent)} disabled={loading} className="text-indigo underline disabled:opacity-50">
                    Resend code
                  </button>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-xl bg-indigo py-3.5 font-semibold text-white transition-colors hover:bg-indigo/90 disabled:opacity-50"
            >
              {loading
                ? step === "details"
                  ? "Sending code…"
                  : "Creating account…"
                : step === "details"
                  ? "Continue"
                  : "Create account"}
            </button>
          </form>

          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

          </>}
          <p className="mt-10 text-center text-xs text-indigo/40">
            Already have an account?{" "}
            <Link href={portal?"/business-login":referralCode ? `/login?ref=${encodeURIComponent(referralCode)}` : "/login"} className="text-indigo underline">
              Log in
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <Signup />
    </Suspense>
  );
}
