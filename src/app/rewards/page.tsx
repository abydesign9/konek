"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {PageHeader} from "@/components/PageHeader";
import {formatDateTime} from "@/lib/format";

type Overview = {
  coins:number|string; dailyStreak:number; weeklyStreak:number; longestWeeklyStreak:number;
  level:string; referralCount:number;
  missions:Array<{code:string;title:string;coin_reward:number;status:string|null}>;
  history:Array<{kind:string;coins:number;created_at:string}>;
};

export default function Rewards(){
  const [data,setData]=useState<Overview|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setFailed(false);
    fetch("/api/rewards",{signal:controller.signal,cache:"no-store"})
      .then(async r=>{
        if(!r.ok)throw Error();
        const value=await r.json();
        if(!Array.isArray(value.history)||!Array.isArray(value.missions)||value.coins==null)throw Error();
        if(!controller.signal.aborted)setData(value);
      }).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[attempt]);
  return <main className="min-h-screen bg-background pb-28">
    <PageHeader title="Rewards" backHref="/home"/>
    <div className="mx-auto grid max-w-5xl items-start gap-5 px-4 py-5 lg:grid-cols-2">
      {failed?<div className="rv-panel" role="alert">
        <p>We couldn’t load your rewards.</p>
        <button className="rv-action mt-4" onClick={()=>retry(n=>n+1)}>Try again</button>
      </div>:!data?<p role="status">Loading rewards…</p>:<>
        <div className="grid min-w-0 gap-5">
          <section className="rounded-3xl bg-gradient-to-br from-[#18143e] to-[#5144dc] p-6 text-white">
            <div className="flex items-center justify-between"><span>Rewards balance</span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-sm capitalize">{data.level}</span>
            </div>
            <p className="my-6 break-words font-heading text-4xl font-bold tracking-tight">{Number(data.coins).toLocaleString("en-NG")} coins</p>
            <dl className="grid grid-cols-2 gap-3 border-t border-white/20 pt-4 text-sm">
              <div><dt>Current streak</dt><dd className="mt-1 text-xl font-bold">{data.dailyStreak} {data.dailyStreak===1?"day":"days"}</dd></div>
              <div><dt>Friends referred</dt><dd className="mt-1 text-xl font-bold">{data.referralCount}</dd></div>
            </dl>
          </section>
          <nav className="rv-links" aria-label="Rewards tools"><Link href="/invite">Invite friends</Link><Link href="/leaderboard">Weekly ranking</Link><Link href="/squads">Squads</Link></nav>
          <section className="rv-panel"><h2>Milestones</h2>
            <p className="mb-4 text-sm">Weekly streak · {data.weeklyStreak} current · {data.longestWeeklyStreak} best</p>
            {!data.missions.length&&<p>No active missions right now.</p>}
            {data.missions.map(m=><div className="flex justify-between gap-3 border-t border-border-soft py-3 text-sm" key={m.code}>
              <div><strong>{m.title}</strong><p className="capitalize">{(m.status||"Available").replaceAll("_"," ")}</p></div><span>{m.coin_reward} coins</span>
            </div>)}
          </section>
        </div>
        <section className="rv-panel"><h2>Reward activity</h2>
          {!data.history.length&&<p className="text-sm">Your first recorded reward will appear here.</p>}
          {data.history.map((e,i)=><div key={e.created_at+i} className="flex justify-between gap-3 border-t border-border-soft py-4 text-sm">
            <div><strong className="capitalize">{e.kind.replaceAll("_"," ")}</strong><p className="text-xs text-text-secondary">{formatDateTime(e.created_at)}</p></div>
            <strong>{Number(e.coins).toLocaleString("en-NG",{signDisplay:"exceptZero"})} coins</strong>
          </div>)}
        </section>
      </>}
    </div>
  </main>;
}
