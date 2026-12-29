"use client";
import {scheduleRead} from "@/lib/scheduleRead";
import type {Saved} from "@/lib/profile/personal";
import {usePersonal} from "@/components/usePersonal";
import {useEffect,useState} from "react";
import {formatMoney} from "@/lib/format";
import {parseNaira} from "@/lib/wallet/parseNaira";

export function SpendingPlan({account,spent,saved}:{account:string;spent:number;saved?:Saved<number>}){
 const key="rv:monthly-plan:"+account;
 const sync=usePersonal(account,"budget",saved);
 const [limit,setLimit]=useState(saved?.value??0);
 const [editing,setEditing]=useState(false);
 const [error,setError]=useState("");
 useEffect(()=>scheduleRead(()=>{if(saved){setLimit(saved.value);return;}try{setLimit(Number(localStorage.getItem(key))||0)}catch{}}),[key,saved]);
 return <section className="rv-panel">
 <div className="flex justify-between gap-3"><h2>Spending plan</h2>
 <button type="button" className="mb-3 text-sm font-semibold text-raviion-green" onClick={()=>setEditing(!editing)}>{editing?"Cancel":limit?"Edit":"Set budget"}</button></div>
 <p className="text-sm">This month · <strong>{formatMoney(spent,"NGN")}</strong>{limit>0&&" of "+formatMoney(limit,"NGN")}</p>
 {limit>0&&<><progress aria-label="Budget used" className="my-2 h-2 w-full accent-raviion-green" max={limit} value={Math.min(spent,limit)}/><p className="text-sm">{formatMoney(Math.abs(limit-spent),"NGN")} {limit>=spent?"remaining":"over budget"}</p></>}
 <p className="mt-2 text-xs text-text-secondary">Includes completed naira purchases. You can still spend above your target.</p>
 {editing&&<form className="mt-3 flex flex-wrap gap-2" onSubmit={async e=>{
 e.preventDefault();const value=parseNaira(String(new FormData(e.currentTarget).get("amount")||""));
 if(!value||value<=0)return setError("Enter a positive amount.");
 setError("");if(await sync.save(value)){setLimit(value);setEditing(false);try{localStorage.removeItem(key)}catch{}}
 }}><input className="min-w-0 flex-1 rounded-xl border px-3" name="amount" aria-label="Monthly budget in naira" inputMode="decimal" placeholder="Amount in ₦" defaultValue={limit?limit/100:""}/><button disabled={sync.busy} className="rv-action">Save</button>{!!limit&&<button type="button" disabled={sync.busy} onClick={async()=>{if(await sync.save(0)){setLimit(0);setEditing(false);}}}>Remove budget</button>}{error&&<p role="alert">{error}</p>}</form>}
 {sync.message&&<p role="alert">{sync.message}</p>}
 </section>
}
