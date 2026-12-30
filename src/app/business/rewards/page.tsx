"use client";
import {TestCash} from "@/app/business/Finance";
import {useState,useEffect} from "react";
import {BusinessShell} from "@/components/BusinessShell";
import {businessFetch} from "@/lib/business/scopedFetch";
import {money} from "@/lib/books/math";

type Rewards={referralHandle:string|null;earnedMinor:number;friends:{name:string;joinedAt:string;status:string;rewardMinor:number}[]};
export default function RewardsPage(){
 const [data,set]=useState<Rewards>(),[error,fail]=useState(false),[notice,tell]=useState(""),[paid,only]=useState(false);
 useEffect(()=>{
   const controller=new AbortController();
   businessFetch("/api/business/rewards",{cache:"no-store",signal:controller.signal}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(set).catch(()=>{if(!controller.signal.aborted)fail(true);});
   return ()=>controller.abort();
 },[]);
 const link=data?.referralHandle?location.origin+"/signup?ref="+encodeURIComponent(data.referralHandle):"";
 const message=encodeURIComponent("Join me on Raviion "+link);
 async function share(copy=false){
   try{
     if(!copy&&navigator.share){await navigator.share({title:"Join Raviion",url:link});return;}
     await navigator.clipboard.writeText(link);tell("Invite link copied");
   }catch{tell("You can copy the link from the field above.");}
 }
 const rows=data?.friends.filter(x=>!paid||x.rewardMinor>0)??[];
 return <BusinessShell><main className="mx-auto max-w-5xl space-y-5">
 {error?<button className="rv-ctl" onClick={()=>location.reload()}>Could not load rewards · Retry</button>:!data?<p>Loading your referrals…</p>:<>
 <section className="reward-hero grid gap-6 rounded-3xl p-6 md:grid-cols-[3fr_2fr] md:p-9">
 <div className="min-w-0"><small>HELP &amp; REWARDS</small><h1 className="my-3 text-3xl font-bold">Invite someone to Raviion</h1>
 <p>This link belongs to your personal account. Earned rewards stay separate from the business wallet.</p>
 {link?<><input className="my-4 w-full rounded-xl border border-dashed border-white/70 bg-white/10 p-3 text-white" aria-label="Invite link" readOnly value={link} onFocus={e=>e.target.select()}/>
 <div className="rv-actions"><button className="rv-ctl" onClick={()=>share()}>Share invite</button><button className="rv-ctl" onClick={()=>share(true)}>Copy link</button></div>
 <div className="mt-4 flex flex-wrap gap-5 text-sm underline"><a href={"https://wa.me/?text="+message} target="_blank" rel="noreferrer">WhatsApp</a><a href={"sms:?body="+message}>SMS</a><a href={"mailto:?subject=Join%20Raviion&body="+message}>Email</a></div>
 <p role="status">{notice}</p></>:<p>No referral code assigned.</p>}</div>
 <div className="rounded-2xl border border-white/20 bg-white/10 p-6"><p>Earned to date</p><strong className="my-4 block text-3xl">{money(data.earnedMinor,"NGN")}</strong>
 <p>{data.friends.length} recent signups</p></div></section>
 <TestCash rewards/>
 <section className="rv-surface"><div className="rv-spread flex-wrap gap-3"><h2>Recent referrals</h2>
 <button className="rv-ctl" onClick={()=>only(!paid)}>{paid?"Show all":"With rewards"}</button></div>
 {rows.map((x,i)=><div className="rv-spread border-t py-4" key={i}><span>{x.name} · {new Date(x.joinedAt).toLocaleDateString("en-GB")}</span><span>{x.status}</span><b>{money(x.rewardMinor,"NGN")}</b></div>)}
 {!rows.length&&<p className="py-8 text-center">No {paid?"rewarded ":""}referrals yet.</p>}
 <small>Showing up to 20 recent signups. A signup alone does not guarantee a reward.</small></section></>}
 </main></BusinessShell>;
}
