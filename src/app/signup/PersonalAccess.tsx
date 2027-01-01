"use client";

import Link from "next/link";
import { useState } from "react";
import { searchResidences } from "@/lib/auth/residences";
import { interests } from "@/lib/auth/intake";

const field = "mt-2 w-full rounded-xl border border-indigo/20 bg-white px-3 py-3 text-base text-indigo";
const button = "w-full rounded-xl bg-indigo py-3.5 font-semibold text-white disabled:opacity-40";

export function Availability({onContinue, initialCountry="", initialUse=""}: {
  onContinue: (country:string, use:string) => void;
  initialCountry?:string;
  initialUse?:string;
}) {
  const [search,setSearch] = useState("");
  const matches = searchResidences(search);
  const [country,setCountry] = useState(initialCountry);
  const [use,setUse] = useState(initialUse);
  return <form className="space-y-5 text-sm text-indigo" onSubmit={e=>{
    e.preventDefault();
    if (country==="NG" && use) onContinue(country,use);
  }}>
    <h2 className="font-heading text-2xl font-bold">Where do you live?</h2>
    <p>Check what you can use before sharing personal details.</p>
    <label className="block font-medium">Find your country of residence
      <input type="search" autoComplete="off" placeholder="Search by name or ISO code" className={field}
        value={search} onChange={e=>{setSearch(e.target.value);setCountry("");}} />
    </label>
    <p role="status">{matches.length ? `${matches.length} results` : "No matches. Try a different country name or two-letter code."}</p>
    <label className="block font-medium">Country of residence
      <select className={field} required disabled={!matches.length} value={country} onChange={e=>setCountry(e.target.value)}>
        <option value="">Select your country</option>
        {matches.map(({code,name,flag})=><option key={code} value={code}>{flag} {name} ({code})</option>)}
      </select>
    </label>
    <label className="block font-medium">What brings you to Raviion?
      <select className={field} required value={use} onChange={e=>setUse(e.target.value)}>
        <option value="">Choose your main interest</option>
        {Object.entries(interests).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    <div aria-live="polite">
      {country && <div className="rounded-xl bg-indigo/5 p-4 leading-relaxed">
        <strong>{country==="NG" ? "You can explore the app" : "Registration isn’t available here yet"}</strong>
        <p className="mt-1">{country==="NG" ? "This pilot is for adults aged 18 or over. Payments, cards, education and connectivity each need separate approval. No live purchases are available." : "You can still explore our services. We won’t ask for documents or contact details."}</p>
      </div>}
    </div>
    {country && country!=="NG" ? <Link prefetch={false} className="block text-center font-semibold underline" href="/personal">Explore personal services</Link> :
      <button className={button} disabled={!country || !use}>Continue</button>}
  </form>;
}

export function SaveKey({value,done}:{value:string;done:()=>void}) {
  return <div className="space-y-5 text-sm text-indigo">
    <h2 className="font-heading text-2xl font-bold">Save your recovery key</h2>
    <p>Store this key in a password manager. You’ll need it with a new email code to reset your password. We only show it once.</p>
    <code className="block break-all rounded-xl bg-indigo/5 p-4 text-base">{value}</code>
    <p>Keep it private. Support will never ask for it.</p>
    <button className={button} onClick={done}>I’ve saved my key</button>
  </div>;
}

export function Recovery({business=false,initialStep="request"}:{business?:boolean;initialStep?:"request"|"reset"}) {
  const [step,setStep] = useState(initialStep);
  const [byPhone,setByPhone]=useState(false);
  const [email,setEmail] = useState("");
  const [key,setKey] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  if (key) return <SaveKey value={key} done={()=>window.location.replace(business?"/business-login":"/login")}/>;
  return <form className="space-y-4 text-sm text-indigo" onSubmit={async e=>{
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/recover",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...data,product:business?"business":"personal",...(byPhone?{phone:email}:{email}),action:step})});
      const result = await res.json();
      if (!res.ok) { setError(business&&result.code==="programme_unavailable"?"Business recovery emails are temporarily unavailable. Your password has not changed.":result.error||"Check your recovery details and try again."); return; }
      if (step==="request") setStep("reset");
      else setKey(result.key);
    } catch { setError("We couldn’t confirm the result. Try signing in before requesting another code."); }
    finally { setBusy(false); }
  }}>
    <h1 className="font-heading text-2xl font-bold">{step==="request"?(business?"Recover your Business account":"Recover your account"):"Set a new password"}</h1>
    <p>{step==="request"?"Use your registered email or phone number. The code goes to your account email. You will also need your recovery key.":"Your code expires in 10 minutes. A reset signs out all devices and pauses new payouts for 24 hours."}</p>
    {step==="request"&&<div className="rv-links">{["Email","Phone"].map((label,i)=><button key={label} type="button" className="rv-action" aria-pressed={byPhone===!!i} disabled={busy} onClick={()=>{setByPhone(!!i);setEmail("");setError("")}}>{label}</button>)}</div>}
    <label className="block">{byPhone?"Registered phone with country code":"Account email"}<input className={field} type={byPhone?"tel":"email"} placeholder={byPhone?"+234…":undefined} required autoComplete={byPhone?"tel":"email"} value={email} readOnly={busy || step==="reset"} onChange={e=>setEmail(e.target.value)}/></label>
    {step==="reset" && <>
      <label className="block">Email code<input className={field} name="code" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}/></label>
      <label className="block">Recovery key<input className={field} name="key" required type="password" autoComplete="off"/></label>
      <label className="block">New password<input className={field} name="password" required minLength={8} type="password" autoComplete="new-password" placeholder="At least 8 characters"/></label>
      <button type="button" className="underline" disabled={busy} onClick={()=>{setStep("request");setError("");}}>Request another code</button>
    </>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button disabled={busy} className={button}>{busy?"Please wait…":step==="request"?"Send email code":"Reset password"}</button>
    <p>Lost your key? <a href={business?"/business-recover/help":"/recover/help"} className="underline">Get help</a></p>
    <a className="block text-center underline" href={business?"/business-login":"/login"}>Back to sign in</a>
  </form>;
}
