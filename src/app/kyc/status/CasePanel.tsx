"use client";
import {accountFetch} from "@/components/AccountLink";
import { useEffect,useState } from "react";

type Row={id:string;state:string;kind:string;version:number;question?:string;answer?:string;proposed?:boolean};
const labels:Record<string,string>={
  mismatch:"Name review",appeal:"Identity appeal",lost_key:"Lost recovery key",
  submitted:"Waiting for review",information:"More information needed",answered:"Response received",
  second_review:"Independent review",upheld:"Decision unchanged",recheck:"Fresh verification permitted",
  escalated:"Referred for identity checks",legal_name:"What explains the name difference?",
  document:"Has your identification document changed?",other:"What would you like us to review?",
  name_changed:"My legal name changed",spelling:"There’s a spelling difference",
  different_document:"I have a different document",need_help:"I need help from support"
};
const style="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white disabled:opacity-40";
export function CasePanel({staff=false,declined=false,initial}:{staff?:boolean;declined?:boolean;initial?:Row[]}) {
  const [rows,setRows]=useState<Row[]|null>(initial??null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const url=staff?"/api/admin/kyc/cases":"/api/kyc/cases";
  useEffect(()=>{
    if (initial) return;
    let live=true;
    accountFetch(url,{cache:"no-store"}).then(async res=>{
      if (!res.ok) throw new Error();
      const data=await res.json();
      if(live) setRows(data);
    }).catch(()=>{if(live) setError("Review details are unavailable. Try refreshing or contact support.");});
    return ()=>{live=false;};
  },[url,initial]);
  async function act(action:string,row?:Row,choice?:string) {
    setBusy(true);
    try {
      const response=await accountFetch(url,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,id:row?.id,version:row?.version,choice})});
      if (!response.ok) throw new Error();
      window.location.reload();
    } catch {setError("We couldn’t confirm this change. Refresh the page to check its status.");setBusy(false);}
  }
  if(error) return <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-indigo">{error}</p>;
  if(!rows) return <p className="py-4 text-sm text-indigo">Loading reviews…</p>;
  if(!rows.length && !declined && !staff) return null;
  return <section className="my-5 space-y-4 rounded-3xl border border-indigo/10 bg-white p-5 text-indigo">
    <h2 className="font-heading text-lg font-semibold">{staff?"Identity review queue":"Your review"}</h2>
    {staff && !rows.length && <p className="text-sm">No cases awaiting a decision.</p>}
    {declined && !rows.some(r=>r.kind==="appeal") && <>
      <p className="text-sm">Think the decision was a mistake? Ask a reviewer to look again. Your current restrictions stay in place.</p>
      <button className={style} disabled={busy} onClick={()=>act("appeal")}>Request a review</button>
    </>}
    {rows.map(row=><div key={row.id} className="space-y-3 border-t border-indigo/10 pt-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-indigo/70">{labels[row.kind]} · {row.id.slice(0,8)}</p>
      <p className="font-bold">{labels[row.state]}</p>
      {row.question && row.state==="information" && <p className="text-sm">{labels[row.question]}</p>}
      {row.answer && <p className="rounded-xl bg-indigo/5 p-3 text-sm">{labels[row.answer]}</p>}
      {!staff && row.state==="information" && <>
        <p className="text-sm">Choose one response. Don’t send documents or passwords.</p>
        {["name_changed","spelling","different_document","need_help"].map(key=><button key={key} disabled={busy} className="block w-full rounded-xl border border-indigo/20 p-3 text-left text-sm font-medium" onClick={()=>act("answer",row,key)}>{labels[key]}</button>)}
      </>}
      {staff && <div className="flex flex-wrap gap-2">
        {row.kind==="lost_key"?<button className={style} disabled={busy} onClick={()=>act("escalate",row)}>Refer for identity checks</button>:
         row.state==="second_review"?<button className={style} disabled={busy || row.proposed} onClick={()=>act("recheck",row)}>{row.proposed?"Waiting for another reviewer":"Authorize a fresh check"}</button>:<>
          {["legal_name","document","other"].map(key=><button key={key} disabled={busy} className="rounded-xl border p-3 text-sm" onClick={()=>act("ask",row,key)}>{labels[key]}</button>)}
          {row.state==="answered" && row.answer!=="need_help" && <button disabled={busy} className={style} onClick={()=>act("propose",row)}>Request second review</button>}
          <button className="rounded-xl border p-3 text-sm" disabled={busy} onClick={()=>act("uphold",row)}>Keep restriction</button>
        </>}
      </div>}
    </div>)}
  </section>;
}
