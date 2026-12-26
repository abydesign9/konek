"use client";

import Image from "next/image";
import {useEffect, useState} from "react";

type Step="login"|"start"|"email"|"scan";
const labels={login:"Sign in",start:"Send verification code",email:"Verify email",scan:"Finish setup and sign in"};
const input="w-full rounded-xl border border-indigo/20 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green";

export default function AdminLoginPage() {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [step,setStep]=useState<Step>("login");
  const [code,setCode]=useState("");
  const [setup,setSetup]=useState<{qr:string;secret:string}|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const credentials=step==="start"||step==="login";

  function reset(next:Step) {
    setStep(next);
    setSetup(null);
    setCode("");
    setPassword("");
    setError("");
  }
  useEffect(()=>{
    if (step!=="scan" && step!=="email") return;
    const timer=setTimeout(()=>{
      reset("start");
      setError("Setup expired. Request a new code and use only the latest QR code.");
    },step==="scan"?300000:600000);
    return ()=>clearTimeout(timer);
  },[step]);

  async function submit(e:React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const login=step==="login";
      const res=await fetch(login?"/api/admin/login":"/api/admin/enroll",{
        method:"POST",cache:"no-store",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify(login?{email,password,code}:step==="start"?{action:step,email,password}:{action:step,code}),
      });
      const data=await res.json().catch(()=>({}));
      setCode("");
      if(!res.ok) {
        if (data.restart) reset("start");
        if(res.status===429) setError("Too many attempts. Wait 15 minutes before trying again.");
        else if(login && res.status===401) setError("Check your staff email, password and latest authenticator code. First time here? Choose Set up authenticator.");
        else setError(data.error||"Sign-in unavailable. Please try again.");
        return;
      }
      setPassword("");
      if(!login && data.step==="email") setStep("email");
      else if(!login && data.step==="scan") {
        setSetup({qr:data.qr,secret:data.secret});
        setStep("scan");
      } else if(data.ok) {
        setSetup(null);
        window.location.replace("/admin/dashboard");
      } else setError("Unexpected response. Please try again.");
    } catch {
      setError("Could not reach Raviion. Check your connection and try again.");
    } finally {setLoading(false);}
  }

  return <main className="min-h-screen flex items-center justify-center px-5 py-8 bg-background">
    <section className="w-full max-w-md rounded-2xl bg-white p-6 raviion-card-shadow sm:p-8">
      <div className="mb-6 flex items-center gap-2">
        <Image src="/brand/raviion-v7.svg" width={32} height={32} alt=""/>
        <strong>Raviion Admin</strong>
        {!credentials && <span className="ml-auto text-xs text-indigo/60">Step {step==="email"?2:3} of 3</span>}
      </div>
      <h1 className="mb-2 text-2xl font-bold text-indigo">{step==="login"?"Sign in":step==="start"?"Set up authenticator":step==="email"?"Check your email":"Scan your QR code"}</h1>
      <div aria-live="polite" className="mb-5 break-words text-sm leading-6 text-indigo/70">
        {step==="login" && <p>Use your staff email, Raviion password and authenticator code.</p>}
        {step==="start" && <p>Step 1 of 3 · Verify your existing staff account. We’ll email you a six-digit code.</p>}
        {step==="email" && <p>Enter the code sent to <strong>{email}</strong>. It expires in 10 minutes. Check your spam folder if needed.</p>}
        {step==="scan" && setup && <>
          <p>In Google Authenticator or another authenticator app, tap + and scan this code within five minutes. Keep the QR code and setup key private.</p>
          <Image unoptimized src={setup.qr} width={240} height={240} className="mx-auto" alt="Private Raviion authenticator QR code"/>
          <details><summary className="cursor-pointer font-semibold">Using the same phone?</summary>
          <p>Choose Enter a setup key in your app. Use Raviion as the account name and choose Time based.</p>
          <code className="select-all break-all">{setup.secret}</code></details>
        </>}
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {credentials && <>
          <input className={input} type="email" autoComplete="username" aria-label="Staff email" placeholder="Staff email" value={email} disabled={loading} onChange={e=>setEmail(e.target.value)} required/>
          <input className={input} type="password" autoComplete="current-password" aria-label="Password" placeholder="Password" value={password} disabled={loading} onChange={e=>setPassword(e.target.value)} required/>
        </>}
        {step!=="start" && <label className="text-sm font-semibold">{step==="email"?"Email verification code":"Authenticator code"}
          <input key={step} className={input+" mt-2 font-normal"} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" value={code} disabled={loading} onChange={e=>setCode(e.target.value.replace(/\s/g,"").slice(0,6))}/>
        </label>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={loading} className="w-full rounded-xl bg-indigo text-white py-3 font-semibold disabled:opacity-50">{loading?"Checking…":labels[step]}</button>
      </form>
      <button type="button" className="mt-4 w-full rounded-xl border border-indigo/15 px-2 py-3 text-sm font-semibold text-indigo" disabled={loading}
        onClick={()=>{
          if(!credentials) void fetch("/api/admin/enroll",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"cancel"})}).catch(()=>{});
          reset(step==="login"||step==="email"?"start":"login");
        }}>{step==="login"?"First time? Set up authenticator":step==="email"?"Start over and request another code":"Back to sign in"}</button>
      <details className="mt-5 border-t pt-4 text-sm leading-6 text-indigo">
        <summary className="cursor-pointer font-semibold">Need help signing in?</summary>
        <p className="mt-2">Only new enrollments can use setup. If you lost your device, contact your operator for verified recovery. Never share your password, QR code or one-time codes.</p>
      </details>
    </section>
  </main>;
}
