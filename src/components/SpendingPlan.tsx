"use client";
import {useEffect,useState} from "react";
import {formatMoney} from "@/lib/format";
import {parseNaira} from "@/lib/wallet/parseNaira";

export function SpendingPlan({account,spent}:{account:string;spent:number}){
 const key="rv:monthly-plan:"+account;
 const [limit,setLimit]=useState(0);
 const [editing,setEditing]=useState(false);
 const [error,setError]=useState("");
 useEffect(()=>{try{setLimit(Number(localStorage.getItem(key))||0)}catch{}},[key]);
 return <section className="rv-panel">
 <div className="flex justify-between gap-3"><h2>Spending plan</h2>
 <button type="button" className="mb-3 text-sm font-semibold text-raviion-green" onClick={()=>setEditing(!editing)}>{editing?"Cancel":limit?"Edit":"Set budget"}</button></div>
 <p className="text-sm">This month · <strong>{formatMoney(spent,"NGN")}</strong>{limit>0&&" of "+formatMoney(limit,"NGN")}</p>
 {limit>0&&<><progress aria-label="Budget used" className="my-2 h-2 w-full accent-raviion-green" max={limit} value={Math.min(spent,limit)}/><p className="text-sm">{formatMoney(Math.abs(limit-spent),"NGN")} {limit>=spent?"remaining":"over budget"}</p></>}
 <p className="mt-2 text-xs text-text-secondary">Delivered personal NGN purchases. This device-only target does not limit payments.</p>
 {editing&&<form className="mt-3 flex flex-wrap gap-2" onSubmit={e=>{
 e.preventDefault();const value=parseNaira(String(new FormData(e.currentTarget).get("amount")||""));
 if(!value||value<=0)return setError("Enter a positive amount.");
 try{localStorage.setItem(key,String(value));setLimit(value);setError("");setEditing(false)}catch{setError("Device storage unavailable.")}
 }}><input className="min-w-0 flex-1 rounded-xl border px-3" name="amount" aria-label="Monthly budget in naira" inputMode="decimal" placeholder="Amount in ₦" defaultValue={limit?limit/100:""}/><button className="rv-action">Save</button>{error&&<p role="alert">{error}</p>}</form>}
 </section>
}
