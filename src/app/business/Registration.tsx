"use client";
import type {Preparation} from "@/lib/business/cac";
import {useState} from "react";

const fields="mt-1 block min-h-12 w-full min-w-0 rounded-xl border border-indigo/20 bg-white px-3 py-3 text-sm text-indigo focus:ring-2 focus:ring-raviion-green";
const products=[["distributions","Airtime and data distributions"],["collections","Business collections"],["cards","Expense cards"],["travel","Corporate travel"],["funding","Business wallet funding"],["vendor_payments","Vendor payments"]];
export default function Registration({submit,initialStep=0,initial,back}:{initial?:Preparation;back?:()=>void;submit:(body:object)=>Promise<void>;initialStep?:number}) {
  const [step,setStep]=useState(initialStep);
  const [review,setReview]=useState<{name:string;number:string;brand:string}|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const titles=["Company details","People and authority","Products and volume"];
  return <div className="mx-auto max-w-lg p-4 text-indigo">
    <form className="rounded-2xl bg-white p-4 raviion-card-shadow sm:p-6" onSubmit={async e=>{
      e.preventDefault();
      setError("");
      const data=new FormData(e.currentTarget);
      if(step<2){
        setReview({name:String(data.get("legalName")),number:String(data.get("regNumber")),brand:String(data.get("brand"))});
        setStep(step+1);window.scrollTo(0,0);return;
      }
      const names=(key:string)=>String(data.get(key)).split("\n").map(n=>n.trim()).filter(Boolean);
      const chosen=data.getAll("products");
      if (!chosen.length) {setError("Choose at least one product.");return;}
      setBusy(true);
      try {
        await submit({...Object.fromEntries(data),directors:names("directors"),owners:names("owners"),
          consent:data.has("consent"),products:chosen});
      } catch (err) {setError(err instanceof Error?err.message:"Check your application before trying again.");}
      finally {setBusy(false);}
    }}>
      <div className="flex items-center justify-between text-xs font-semibold text-indigo/70"><span>Business account application</span><span>Step {step+1} of 3</span></div>
      <div className="my-4 flex gap-1.5">{titles.map((t,i)=><span key={t} className={"h-1.5 flex-1 rounded-full "+(i<=step?"bg-raviion-green":"bg-indigo/10")}/>)}</div>
      <h1 className="mb-4 font-heading text-2xl font-bold">{titles[step]}</h1>
      <fieldset hidden={step!==0} className="space-y-3 text-sm">
        <label className="block">Registration country<select name="jurisdiction" className={fields}><option value="NG">Nigeria</option></select></label>
        <label className="block">Registered business name<input defaultValue={initial?.name} required={step===0} name="legalName" maxLength={160} minLength={2} className={fields} placeholder="As registered with CAC"/></label>
        <label className="block">CAC registration number<input defaultValue={initial?.number} name="regNumber" required={step===0} minLength={3} maxLength={40} className={fields} placeholder="RC1234567"/></label>
        <label className="block">Brand name (optional)<input defaultValue={initial?.brand} name="brand" minLength={2} maxLength={80} className={fields}/></label>
        <label className="block">Business type<select name="businessType" className={fields}>
          <option value="sme">Small or medium business</option><option value="hr_bulk">HR / staff benefits</option>
          <option value="reward_platform">Rewards platform</option><option value="travel_corporate">Corporate travel</option><option value="white_label">White label</option>
        </select></label>
        <label className="block">Main business activity<textarea defaultValue={initial?.activity} name="activity" maxLength={300} minLength={2} required={step===0} className={fields} placeholder="What does your company do?"/></label>
      </fieldset>
      <fieldset hidden={step!==1} className="space-y-3 text-sm">
        <p className="rounded-xl bg-ivory p-3 text-xs leading-5">Enter one name per line. Leave out identity numbers, passwords and bank details.</p>
        <label className="block">{initial?.kind==="BN"?"Proprietors":"Directors or authorised officers"}<textarea name="directors" required={step===1} className={fields} placeholder="Full legal names"/></label>
        <label className="block">Controlling owners<textarea name="owners" required={step===1} className={fields} placeholder="Full legal names"/></label>
        <label className="block">Certificate or authority document reference<input name="authorityRef" minLength={6} maxLength={80} required={step===1} className={fields} placeholder="Document reference or case ID"/></label>
        <p className="text-xs leading-5 text-indigo/70">Use a reference from your registration or authorisation document. Our team checks your authority separately.</p>
      </fieldset>
      <fieldset hidden={step!==2} className="space-y-3 text-sm">
        {review&&<div className="break-words rounded-2xl bg-ivory p-4">
          <p className="text-xs font-semibold text-indigo/70">Account application</p>
          <p className="mt-1 font-heading text-lg font-bold">{review.name}</p>
          <p>CAC · {review.number}</p>{review.brand&&<p>Trading as {review.brand}</p>}
          <button type="button" className="mt-2 font-semibold underline" onClick={()=>setStep(0)}>Edit business details</button>
        </div>}
        <label className="block">Expected monthly volume (NGN)<input name="monthlyNgn" inputMode="decimal" required={step===2} pattern="[0-9]{1,13}([.][0-9]{1,2})?" className={fields} placeholder="0.00"/></label>
        <p className="font-semibold">Which products do you need?</p>
        {products.map(([value,label])=><label key={value} className="flex items-center gap-3"><input name="products" value={value} type="checkbox" className="h-4 w-4 accent-indigo"/>{label}</label>)}
        <p className="rounded-xl bg-ivory p-3 text-xs leading-5">Each product is reviewed separately. Submitting this form does not enable payments.</p>
        <label className="flex items-start gap-3 text-xs leading-5"><input type="checkbox" name="consent" required={step===2} className="mt-1 h-4 w-4 shrink-0"/>I am authorized to act for this business and consent to verification of the details provided.</label>
      </fieldset>
      {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
      <div className="mt-5 flex items-center gap-4">
        {step===0&&back&&<button type="button" className="p-2 text-sm font-semibold" onClick={back}>Back</button>}
        {step>0 && <button type="button" className="p-2 text-sm font-semibold" disabled={busy} onClick={()=>{setError("");setStep(step-1);}}>Back</button>}
        <button disabled={busy} type="submit" className="flex-1 rounded-xl bg-indigo px-3 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy?"Submitting…":step===2?"Submit for review":"Continue"}</button>
      </div>
    </form>
  </div>;
}
