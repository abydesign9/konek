"use client";
import Link from "next/link";
import {scheduleRead} from "@/lib/scheduleRead";
import type {Saved} from "@/lib/profile/personal";
import {usePersonal} from "@/components/usePersonal";

import { useEffect, useState } from "react";
import { formatMoney } from "@/lib/format";
import { parseNaira } from "@/lib/wallet/parseNaira";

type Goal = { name: string; target: number; saved: number };

export default function WalletInsights({ account,saved,funds }: { funds?:number;account: string;saved?:Saved<Goal|null> }) {
  const key = "raviion.goal.v7." + account;
  const sync=usePersonal(account,"goal",saved);
  const [goal, setGoal] = useState<Goal | null>(saved?.value??null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  useEffect(()=>scheduleRead(()=>{
    if(saved){setGoal(saved.value);return;}
    try {
      const g = JSON.parse(localStorage.getItem(key) || "null");
      if (typeof g?.name === "string" && Number.isSafeInteger(g.target) && g.target > 0 &&
        Number.isSafeInteger(g.saved) && g.saved >= 0) setGoal(g);
    } catch { setError("This browser could not load a saved goal."); }
  }), [key,saved]);
  async function update(value:Goal|null){
    if(!await sync.save(value))return;
    try{localStorage.removeItem(key);}catch{}
    setGoal(value);setError("");setEditing(false);
  }
  const total=(goal?.saved??0)+(funds??0);
  return <section className="rv-panel mx-4 mt-6">
    <div className="flex items-center justify-between gap-2">
      <h2>Savings goal</h2>
      <button className="min-h-11 text-sm font-semibold text-[#5144dc]" onClick={() => {
        setEditing(!editing); setError("");
      }}>{editing ? "Cancel" : goal ? "Update goal" : "Set a goal"}</button>
    </div>
    {!editing && goal && <div className="my-3 rounded-2xl bg-gradient-to-br from-[#151337] to-[#5344da] p-5 text-white">
      <p className="break-words text-sm font-semibold">{goal.name}</p>
      <p className="mt-4 break-words font-heading text-2xl font-bold">{formatMoney(total,"NGN")}</p>
      <progress className="my-2 h-2 w-full accent-[#91f0d3]" aria-label="Goal progress" value={Math.min(total,goal.target)} max={goal.target}/>
      <p className="text-sm">{total >= goal.target ? "Goal reached" : formatMoney(goal.target-total,"NGN")+" to go"} · Target {formatMoney(goal.target,"NGN")}</p>
    </div>}
    <p className="text-sm text-text-secondary">Track what you’ve set aside for a trip or another goal. Saving a goal won’t move money.</p>
    {funds!==undefined&&<Link className="mt-2 block font-bold text-indigo" href="/wallet/goals">Move savings · {formatMoney(funds,"NGN")} set aside</Link>}
    {editing && <form className="mt-4 grid gap-3 text-sm" onSubmit={e => {
      e.preventDefault();
      const fields = new FormData(e.currentTarget);
      const name = String(fields.get("name")).trim();
      const target = parseNaira(String(fields.get("target")));
      const amount = String(fields.get("saved"));
      const saved = /^0(\.0{1,2})?$/.test(amount) ? 0 : parseNaira(amount);
      if (!name || !target || saved === null) return setError("Enter a name, a positive target and an amount saved in naira.");
      update({name,target,saved});
    }}>
      <label>Goal name<input className="mt-1 w-full rounded-xl border p-3" name="name" maxLength={48} placeholder="Family trip" required defaultValue={goal?.name}/></label>
      <label>Target (₦)<input className="mt-1 w-full rounded-xl border p-3" name="target" inputMode="decimal" required defaultValue={goal && (goal.target/100).toFixed(2) || ""}/></label>
      <label>Saved outside the wallet (₦)<input className="mt-1 w-full rounded-xl border p-3" name="saved" inputMode="decimal" required defaultValue={goal ? (goal.saved/100).toFixed(2) : "0"}/></label>
      <button className="rounded-xl bg-indigo p-3 font-semibold text-white" disabled={sync.busy}>Save goal</button>
      {goal && <button type="button" className="p-2 text-red-700" onClick={() => {if (confirm("Remove this goal from your account?")) update(null);}}>Remove goal</button>}
    </form>}
    {sync.message&&<p role="alert">{sync.message}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </section>;
}
