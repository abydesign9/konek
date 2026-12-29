"use client";
import {accountFetch} from "@/components/AccountLink";

import {useEffect,useState} from "react";
import Link from "@/components/AccountLink";
import {PageHeader} from "@/components/PageHeader";

export default function PersonalInformationPage(){
  const [name,setName]=useState("");
  const [dob,setDob]=useState("");
  const [ready,setReady]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [next,setNext]=useState(false);
  const [country,setCountry]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    accountFetch("/api/profile",{cache:"no-store",signal:controller.signal}).then(async r=>{
      if(!r.ok)throw Error();
      const data=await r.json();
      setName(data.full_name??"");
      setDob(data.date_of_birth?.slice(0,10)??"");
      setCountry(data.country_code);
      setReady(true);
    }).catch(()=>{if(!controller.signal.aborted)setError("Could not load your profile. Please reopen this page.")});
    return ()=>controller.abort();
  },[]);
  async function submit(e:React.FormEvent){
    e.preventDefault();
    if(!ready||saving||!name.trim()||!dob)return;
    setError("");
    setSaving(true);
    try{
      const r=await accountFetch("/api/profile",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({fullName:name.trim(),dob})});
      if(!r.ok)throw Error();
      setNext(true);
    }catch{setError("Could not save your details. Check your information and try again.")}
    finally{setSaving(false)}
  }
  return <main>
    <PageHeader title={next?"Identity check":"Personal information"} backHref="/kyc"/>
    <div className="v7-stack">
      <section className="rv-panel">
        <p className="text-xs">Step {next?2:1} of 7</p>
        <progress className="mb-5 h-2 w-full accent-indigo" max={7} value={next?2:1}/>
        {next?<div className="grid gap-4">
          {country==="NG"?<>
            <h2>Choose a method</h2>
            <div className="grid grid-cols-2 gap-3">{["BVN","NIN"].map(m=><Link className="v7-custom" key={m} href={"/kyc/bvn?method="+m.toLowerCase()}>{m}</Link>)}</div>
            <p className="text-sm">Use the name and date of birth on your identification. Only test checks are supported.</p>
          </>:<Link href="/kyc">View available verification methods</Link>}
          <button onClick={()=>setNext(false)}>Edit personal information</button>
        </div>:<form onSubmit={submit} className="grid gap-5">
          <label className="text-sm font-semibold">Full name<input className="mt-2 block w-full rounded-xl border p-3 text-base" value={name} onChange={e=>setName(e.target.value)} required disabled={!ready||saving}/></label>
          <label className="text-sm font-semibold">Date of birth<input className="mt-2 block w-full rounded-xl border p-3 text-base" type="date" max={new Date().toISOString().slice(0,10)} value={dob} onChange={e=>setDob(e.target.value)} required disabled={!ready||saving}/></label>
          <p className="text-xs">Continuing saves these details to your profile.</p>
          {error&&<p role="alert">{error}</p>}
          <button className="rv-action disabled:opacity-50" disabled={!ready||!name.trim()||!dob||saving}>{saving?"Saving…":"Continue"}</button>
        </form>}
      </section>
      <Link className="text-center text-sm" href="/kyc">All checks</Link>
    </div>
  </main>;
}
