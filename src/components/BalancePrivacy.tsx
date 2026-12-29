"use client";
import {scheduleRead} from "@/lib/scheduleRead";
import { useEffect, useState } from "react";

const key="raviion.privacy.mask-on-open";
export function useBalancePrivacy(){
  const [hidden,setHidden]=useState(true);
  useEffect(()=>scheduleRead(()=>{
    try { setHidden(localStorage.getItem(key)==="yes"); } catch { /* keep masked */ }
  }),[]);
  return [hidden,setHidden] as const;
}

export function BalancePrivacy(){
  const [enabled,setEnabled]=useState<boolean|null>(null);
  const [error,setError]=useState(false);
  useEffect(()=>scheduleRead(()=>{
    try { setEnabled(localStorage.getItem(key)==="yes"); } catch { setError(true); }
  }),[]);
  return <section className="rv-panel">
    <h2>Privacy on this device</h2>
    <label className="flex min-h-12 items-center justify-between gap-4 text-sm font-semibold">
      Hide balance on launch
      <input className="h-5 w-5 accent-[#5144dc]" type="checkbox" checked={!!enabled} disabled={enabled===null}
        onChange={e=>{
          try {
            localStorage.setItem(key,e.target.checked?"yes":"no");
            setEnabled(e.target.checked);
            setError(false);
          } catch { setError(true); }
        }}/>
    </label>
    <p className="text-sm text-text-secondary">Mask the balance cards on Home and Wallets when you open them. Tap the eye to reveal a balance.</p>
    {error && <p role="alert">This browser could not save your preference.</p>}
  </section>;
}
