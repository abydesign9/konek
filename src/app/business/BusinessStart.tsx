"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {businessFetch} from "@/lib/business/scopedFetch";
import type {Draft,Preparation} from "@/lib/business/cac";
import Registration from "./Registration";
import {V7Icon} from "@/components/V7Icon";

const clean:Preparation={name:"",brand:"",activity:"",kind:"BN",number:""};
const button="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#5144dc] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50";
const field="mt-1 block w-full rounded-xl border border-indigo/15 bg-white p-3 text-base";
const panel="rounded-3xl border border-indigo/10 bg-white p-5 sm:p-7";
const portal="https://icrp.cac.gov.ng/";
function official(label:string,path=""){
  return <a target="_blank" rel="noopener noreferrer" className="inline-block py-2 font-semibold text-[#5144dc] underline underline-offset-4" href={portal+path}>{label} ↗</a>;
}

export default function BusinessStart({owner,submit}:{owner:string;submit:(body:object)=>Promise<void>}){
  const [draft,setDraft]=useState<Draft|null>(null);
  const [form,set]=useState(clean);
  const [eligible,verify]=useState(false);
  const [stage,show]=useState<"loading"|"start"|"prepare"|"certificate"|"apply">("loading");
  const [busy,lock]=useState(false);
  const [message,say]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    businessFetch("/api/business/cac",{headers:{"x-raviion-applicant":owner},signal:controller.signal})
      .then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);
        if(controller.signal.aborted)return;
        verify(d.eligible);setDraft(d.draft);set(d.draft??clean);show("start");
      }).catch(()=>{if(!controller.signal.aborted)say("Couldn’t load your saved details. Refresh to try again.");});
    return ()=>controller.abort();
  },[owner]);
  function go(next:typeof stage){say("");show(next);window.scrollTo(0,0);}
  async function save(value:Preparation|null,apply=false){
    if(busy)return;
    lock(true);say("");
    try{
      const r=await businessFetch("/api/business/cac",{method:"POST",headers:{"x-raviion-applicant":owner,"Content-Type":"application/json"},
        body:JSON.stringify({draft:value,version:draft?.version??null})});
      const d=await r.json();
      if(!r.ok){say(d.error||"Couldn’t save your details.");return;}
      setDraft(d.draft);set(d.draft??clean);
      if(apply&&eligible)go("apply");
      else {go("start");say(value?"Details saved. Return here when you’re ready to continue.":"Draft removed.");}
    }catch{say("Couldn’t confirm the save. Refresh to check your draft.");}
    finally{lock(false);}
  }
  if(stage==="loading")return <main className="p-8" role="status">{message||"Loading your business details…"}</main>;
  if(stage==="apply")return <main className="min-h-screen bg-ivory"><Registration initial={form} back={()=>go("certificate")} submit={submit}/></main>;
  const preparing=stage==="prepare";
  return <main className="mx-auto max-w-6xl px-4 py-6 text-indigo sm:px-7 sm:py-10">
    {stage==="start"?<>
      <section className="relative overflow-hidden rounded-[28px] bg-[#19163d] px-6 py-9 text-white sm:p-12">
        <div className="absolute -right-14 -top-24 h-96 w-96 rounded-full bg-[#6253eb] opacity-60 blur-3xl"/>
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="mb-4 text-xs font-bold uppercase tracking-[.18em] text-[#bbf6bc]">Ravion Business</p>
            <h1 className="font-heading text-3xl font-bold leading-tight tracking-tight sm:text-5xl">Open a business account tailored to your brand.</h1>
            <p className="mt-4 max-w-xl leading-7 text-white/85">Manage funds, receive payments, and conduct transactions under your company’s official name.</p>
            <p className="mt-4 text-sm text-[#dcd8ff]">Applications are open. Live payments and collections are coming soon.</p>
          </div>
          <div className="min-w-0 rounded-3xl border border-white/20 bg-white/10 p-6">
            <div className="flex items-center justify-between text-sm"><span>Business profile</span><V7Icon name="store"/></div>
            <p className="mt-8 break-words font-heading text-2xl font-bold">{draft?.brand||draft?.name||"Your brand"}</p>
            <p className="mt-1 break-words text-sm text-white/80">{draft?.name||"Registered name"}</p>
            <p className="mt-6 border-t border-white/20 pt-4 text-sm">{draft?"Saved draft · Not verified":"Preview · Nigeria"}</p>
          </div>
        </div>
      </section>
      {message&&<p className="mt-4" role="status">{message}</p>}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <section className={panel}>
          <V7Icon name="store" size={24}/><h2 className="mt-4 font-heading text-xl font-bold">Register with CAC</h2>
          <p className="my-3 text-sm leading-6">Save a proposed name and business activity here. Complete your filing on the Corporate Affairs Commission portal.</p>
          <button className={button} onClick={()=>go("prepare")}>{draft?"Continue CAC preparation":"Start CAC registration"}</button>
        </section>
        <section className={panel}>
          <V7Icon name="receipt" size={24}/><h2 className="mt-4 font-heading text-xl font-bold">Already registered?</h2>
          <p className="my-3 text-sm leading-6">Use the name and number on your CAC certificate to apply. We’ll check the business and your authority to act for it.</p>
          <button className={button} onClick={()=>go("certificate")}>{draft?.number?"Continue business application":"I have a CAC certificate"}</button>
        </section>
      </div>
      {!eligible&&<p className="mt-5 rounded-xl bg-white p-4 text-sm">You can save a draft now. <Link href="/kyc" className="font-semibold underline">Verify your personal account</Link> before submitting.</p>}
      <div className="mt-6 flex flex-wrap items-center gap-5 text-sm font-semibold">
        <Link href="/business-solutions">Explore business tools →</Link><Link href="/home">Personal home</Link><Link href="/support">Get support</Link>
        {draft&&<button disabled={busy} className="text-red-700" onClick={()=>{if(confirm("Remove your saved draft from Ravion Business? This won’t affect a CAC filing."))void save(null);}}>Remove draft</button>}
      </div>
    </>:<>
      <button className="mb-5 font-semibold" onClick={()=>{set(draft??clean);go("start");}} disabled={busy}>← Back to business setup</button>
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <form className={panel+" grid gap-4 text-sm"} onSubmit={e=>{e.preventDefault();void save(form,!preparing);}}>
          <h1 className="font-heading text-2xl font-bold">{preparing?"Prepare your CAC registration":"Use your CAC certificate"}</h1>
          <label>Registration type<select className={field} value={form.kind} onChange={e=>set({...form,kind:e.target.value as Preparation["kind"]})}>
            <option value="BN">Business name</option><option value="RC">Company</option><option value="other">Other CAC registration</option>
          </select></label>
          <label>{preparing?"Proposed business name":"Official name on certificate"}<input className={field} required minLength={2} maxLength={160} value={form.name} onChange={e=>set({...form,name:e.target.value})}/></label>
          {!preparing&&<label>CAC registration number<input className={field} required minLength={3} maxLength={40} value={form.number} placeholder="As shown on your certificate" onChange={e=>set({...form,number:e.target.value})}/></label>}
          <label>Brand name (optional)<input className={field} minLength={2} maxLength={80} value={form.brand} onChange={e=>set({...form,brand:e.target.value})}/></label>
          <label>Main business activity<textarea className={field} placeholder="What do you sell or provide?" maxLength={300} value={form.activity} onChange={e=>set({...form,activity:e.target.value})}/></label>
          <p className="leading-6">Your draft is private to your Ravion Business account. Saving it won’t reserve a name or submit a filing to CAC.</p>
          {message&&<p role="alert" className="text-red-700">{message}</p>}
          <button className={button} disabled={busy}>{busy?"Saving…":preparing?"Save preparation":eligible?"Continue to application":"Save certificate details"}</button>
          {!preparing&&!eligible&&<Link className="font-semibold underline" href="/kyc">Check personal verification</Link>}
        </form>
        <aside className={panel+" self-start text-sm leading-6"}>
          <h2 className="mb-4 font-heading text-xl font-bold">Your registration checklist</h2>
          <ol className="list-decimal space-y-4 pl-5">
            <li>Look up existing records. A search result doesn’t reserve a name.<br/>{official("Search CAC records","public-search")}</li>
            <li>Create a CAC account or sign in. Follow the portal’s instructions for name approval, supporting documents and fees.<br/>{official("Create CAC account","auth/new-account")} · {official("Open CAC portal")}</li>
            <li>After approval, return here with your certificate. Check the spelling and registration number before submitting.<br/>{official("CAC e-Certificate","sublink/e-certificate")}</li>
          </ol>
          {preparing&&<button disabled={busy} className="mt-5 font-semibold underline" type="button" onClick={()=>go("certificate")}>I have my certificate →</button>}
        </aside>
      </div>
    </>}
  </main>;
}
