"use client";

import { useEffect, useState } from "react";
import { formatMoney } from "@/lib/format";
import { parseNaira } from "@/lib/wallet/parseNaira";

type Goal = { name: string; target: number; saved: number };

export default function WalletInsights({ account }: { account: string }) {
  const key = "raviion.goal.v7." + account;
  const [goal, setGoal] = useState<Goal | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem(key) || "null");
      if (typeof g?.name === "string" && Number.isSafeInteger(g.target) && g.target > 0 &&
        Number.isSafeInteger(g.saved) && g.saved >= 0) setGoal(g);
    } catch { setError("This browser could not load a saved goal."); }
  }, [key]);
  function update(value: Goal | null) {
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
      setGoal(value);
      setError("");
      setEditing(false);
    } catch { setError("Enable storage in this browser to save a goal."); }
  }
  return <section className="rv-panel mx-4 mt-6">
    <div className="flex items-center justify-between gap-2">
      <h2>Savings goal</h2>
      <button className="min-h-11 text-sm font-semibold text-[#5144dc]" onClick={() => {
        setEditing(!editing); setError("");
      }}>{editing ? "Cancel" : goal ? "Update goal" : "Set a goal"}</button>
    </div>
    {!editing && goal && <div className="my-3 rounded-2xl bg-gradient-to-br from-[#151337] to-[#5344da] p-5 text-white">
      <p className="break-words text-sm font-semibold">{goal.name}</p>
      <p className="mt-4 break-words font-heading text-2xl font-bold">{formatMoney(goal.saved,"NGN")}</p>
      <progress className="my-2 h-2 w-full accent-[#91f0d3]" aria-label="Goal progress" value={Math.min(goal.saved,goal.target)} max={goal.target}/>
      <p className="text-sm">{goal.saved >= goal.target ? "Goal reached" : formatMoney(goal.target-goal.saved,"NGN")+" to go"} · Target {formatMoney(goal.target,"NGN")}</p>
    </div>}
    <p className="text-sm text-text-secondary">Track what you’ve set aside for a trip or another goal. Entries stay in this browser and do not move money.</p>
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
      <label>Already saved (₦)<input className="mt-1 w-full rounded-xl border p-3" name="saved" inputMode="decimal" required defaultValue={goal ? (goal.saved/100).toFixed(2) : "0"}/></label>
      <button className="rounded-xl bg-indigo p-3 font-semibold text-white">Save goal</button>
      {goal && <button type="button" className="p-2 text-red-700" onClick={() => {if (confirm("Remove this goal from this browser?")) update(null);}}>Remove goal</button>}
    </form>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </section>;
}
