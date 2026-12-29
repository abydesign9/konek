"use client";
import {useRetryDelay} from "@/lib/useRetryDelay";
import {PortalStory} from "@/components/PortalStory";

import Image from "next/image";
import {useEffect, useState} from "react";

type Step="login"|"start"|"email"|"operator"|"scan";
const labels={operator:"Check approval",login:"Sign in",start:"Send verification code",email:"Verify email",scan:"Finish setup and sign in"};
const input="w-full rounded-xl border border-indigo/20 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-raviion-green";

export default function AdminLoginPage() {
  const [recovery,setRecovery]=useState(false);
  const [operator,setOperator]=useState(false);
  const [statement,setStatement]=useState("");
  const [copied,setCopied]=useState(false);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [step,setStep]=useState<Step>("login");
  const [code,setCode]=useState("");
  const [setup,setSetup]=useState<{qr:string;secret:string}|null>(null);
  const [error,setError]=useState("");
  const {seconds,delay}=useRetryDelay();
  const [loading,setLoading]=useState(false);
  const credentials=step==="start"||step==="login";

  function reset(next:Step) {
    setStep(next);
    setStatement("");
    setCopied(false);
    setOperator(false);
    setSetup(null);
    setCode("");
    setPassword("");
    setError("");
  }
  useEffect(()=>{
    if (step!=="scan" && step!=="email" && step!=="operator") return;
    const timer=setTimeout(()=>{
      reset("start");
      setError("Setup expired. Request a new code and use only the latest QR code.");
    },step==="scan"?300000:600000);
    return ()=>clearTimeout(timer);
  },[step]);

  async function submit(e:React.FormEvent) {
    e.preventDefault();
    if (loading||seconds) return;
    setLoading(true);
    setError("");
    try {
      const login=step==="login";
      const res=await fetch(login?"/api/admin/login":"/api/admin/enroll",{
        method:"POST",cache:"no-store",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify(login?{email,password,code}:step==="start"?{action:step,email,password,method:recovery?"recovery":operator?"operator":"email"}:{action:step,code}),
      });
      delay(res);
      const data=await res.json().catch(()=>({}));
      setCode("");
      if(!res.ok) {
        if (data.restart) reset("start");
        if(res.status===429) setError("Too many attempts. Wait before trying again.");
        else if(login && res.status===401) setError("We couldn’t sign you in. Check your staff email, password and latest authenticator code. First time here? Choose Set up authenticator.");
        else setError(data.error||"Sign-in unavailable. Please try again.");
        return;
      }
      setPassword("");
      if(!login && data.step==="email") setStep("email");
      else if(!login && data.step==="operator") {
        setStatement(data.statement);
        setStep("operator");
      }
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

  return <main className="rv-access rv-staff-entry">
    <PortalStory staff/>
    <section className="w-full max-w-md rounded-2xl bg-white p-6 raviion-card-shadow sm:p-8">
      <div className="mb-6 flex items-center gap-2">
        <Image src="/brand/raviion-v7.svg" width={32} height={32} alt=""/>
        <strong className="rv-access-label">Raviion Admin</strong>
        {!credentials && <span className="ml-auto text-xs text-indigo/60">Step {step==="scan"?3:2} of 3</span>}
      </div>
      <h1 className="mb-2 text-2xl font-bold text-indigo">{step==="login"?"Staff sign in":step==="start"?"Set up authenticator":step==="operator"?recovery?"Awaiting staff verification":"Approve in Supabase":step==="email"?"Check your email":"Scan your QR code"}</h1>
      <div aria-live="polite" className="mb-5 break-words text-sm leading-6 text-indigo/70">
        {step==="login" && <p>Use your staff email, Raviion password and authenticator code.</p>}
        {step==="start" && <p>Step 1 of 3 · Verify your existing staff account. {recovery?"A different authorised administrator must verify your identity.":operator?"You’ll confirm this request in your Supabase dashboard.":"We’ll email you a six-digit code."}</p>}
        {step==="operator" && <div className="space-y-3">
          {recovery?<><p>Give this request ID and your staff email to a different super admin. They must verify your identity in Settings → Staff authenticator recovery. Keep this browser open.</p>
          <code className="block break-all">{statement}</code><p>Approval closes your existing staff sessions. Check approval here within ten minutes to pair a new authenticator.</p></>:<>
          <p>Approve only your own request for <strong>{email}</strong>. This expires in 10 minutes. Keep this tab open.</p>
          <p>Copy the statement below. In your <a href="https://supabase.com/dashboard/projects" target="_blank" rel="noopener noreferrer" className="font-semibold underline">Supabase dashboard ↗</a>, open the Raviion production project and choose SQL Editor → New query.</p>
          <pre className="select-all whitespace-pre-wrap break-all rounded-xl bg-indigo/5 p-3 text-xs leading-5">{statement}</pre>
          <button type="button" className="font-semibold text-raviion-green" onClick={async()=>{
            try{await navigator.clipboard.writeText(statement);setCopied(true);}
            catch{setError("Select and copy the statement above.");}
          }}>{copied?"Copied ✓":"Copy approval statement"}</button>
          <p>Run it once. Check that it returns your email, then come back and select Check approval. This only approves this browser’s setup request.</p></>}
        </div>}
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
          <label>Staff email<input className={input} type="email" autoComplete="username" aria-label="Staff email" placeholder="Staff email" value={email} disabled={loading} onChange={e=>setEmail(e.target.value)} required/></label>
          <label>Password<input className={input} type="password" autoComplete="current-password" aria-label="Password" placeholder="Password" value={password} disabled={loading} onChange={e=>setPassword(e.target.value)} required/></label>
        </>}
        {step==="start" && <fieldset className="space-y-2 text-sm">
          <legend className="mb-2 font-semibold">Verification method</legend>
          <label className="flex gap-2"><input name="method" type="radio" checked={!operator&&!recovery} disabled={loading} onChange={()=>{setRecovery(false);setOperator(false);}}/>Email verification code</label>
          <label className="flex items-start gap-2"><input name="method" className="mt-1" type="radio" checked={operator&&!recovery} disabled={loading} onChange={()=>{setRecovery(false);setOperator(true);}}/>Supabase approval (super-admin only)</label>
          <label className="flex gap-2"><input name="method" type="radio" checked={recovery} disabled={loading} onChange={()=>{setRecovery(true);setOperator(false);}}/>Replace a lost authenticator</label>
        </fieldset>}
        {step!=="start" && step!=="operator" && <label className="text-sm font-semibold">{step==="email"?"Email verification code":"Authenticator code"}
          <input key={step} className={input+" mt-2 font-normal"} placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" value={code} disabled={loading} onChange={e=>setCode(e.target.value.replace(/\s/g,"").slice(0,6))}/>
        </label>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={loading||seconds>0} className="w-full rounded-xl bg-indigo text-white py-3 font-semibold disabled:opacity-50">{seconds?"Try again in "+seconds+"s":loading?"Checking…":step==="start"&&recovery?"Request recovery":step==="start"&&operator?"Request Supabase approval":labels[step]}</button>
      </form>
      <button type="button" className="mt-4 w-full rounded-xl border border-indigo/15 px-2 py-3 text-sm font-semibold text-indigo" disabled={loading}
        onClick={async()=>{
          if(!credentials) await fetch("/api/admin/enroll",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"cancel"})}).catch(()=>{});
          reset(step==="login"||step==="email"||step==="operator"?"start":"login");
        }}>{step==="login"?"Set up or recover authenticator":step==="email"||step==="operator"?"Change verification method":"Back to sign in"}</button>
      <details className="mt-5 border-t pt-4 text-sm leading-6 text-indigo">
        <summary className="cursor-pointer font-semibold">Need help signing in?</summary>
        <p className="mt-2">Use recovery if you lost an enrolled device. Never share your password, QR code or one-time codes.</p>
      </details>
    </section>
  </main>;
}
