"use client";
import {usePathname} from "next/navigation";
import {useState} from "react";

export default function AssistedRecovery() {
  const business=usePathname().startsWith("/business-recover");
  const [step,setStep]=useState(0);
  const [email,setEmail]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  return <main className="flex min-h-screen items-center justify-center bg-background p-5 text-indigo">
    <form className="w-full max-w-md space-y-5 rounded-3xl bg-white p-7 shadow-sm" onSubmit={async e=>{
      e.preventDefault();
      const code=new FormData(e.currentTarget).get("code");
      setBusy(true); setError("");
      try {
        const res=await fetch("/api/auth/recover",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({product:business?"business":"personal",action:step?"help":"help_code",email,code})});
        if(business&&res.status===503){setError("Business recovery is temporarily unavailable. Try again later.");return;}
        if(!res.ok) throw new Error();
        setStep(step+1);
      } catch {setError("We couldn’t confirm your request. Check your details and try again later.");}
      finally {setBusy(false);}
    }}>
      <h1 className="font-heading text-2xl font-bold">{step===2?"Request received":"Lost your recovery key?"}</h1>
      <p className="text-sm leading-relaxed">{step===2?"If an account matches, the support team will review your request. Your sign-in details haven’t changed.":"Verify your contact email to request a review. You’ll still need an independent identity check before access can be restored."}</p>
      {step<2 && <>
        <label className="block text-sm">Account email<input className="mt-2 block w-full rounded-xl border p-3" required readOnly={busy || step===1} type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
        {step===1 && <label className="block text-sm">Email code<input name="code" className="mt-2 block w-full rounded-xl border p-3" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"/></label>}
        {business&&step===1&&<button type="button" className="underline" disabled={busy} onClick={()=>{setStep(0);setError("");}}>Change email or request a new code</button>}
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <button disabled={busy} className="w-full rounded-xl bg-indigo py-3 font-semibold text-white">{busy?"Please wait…":step?"Request review":"Send email code"}</button>
      </>}
      <a href={business?"/business-login":"/login"} className="block text-center text-sm underline">Back to sign in</a>
    </form>
  </main>;
}
