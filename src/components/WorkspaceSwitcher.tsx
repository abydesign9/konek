"use client";

import {useEffect,useState,type ReactNode} from "react";

type Choice={id:string;name:string;role:string;status:string;invitation:string|null;expires:string|null};
type Options={registration:boolean;user:string;choices:Choice[]};
type Props={choices:Choice[];active:string|null;select:(id:string)=>void;accept:(choice:Choice)=>void;decline?:(choice:Choice)=>void;busy:boolean};

export function WorkspaceMenu({choices,active,select,accept,decline,busy}:Props) {
  const companies=choices.filter(c=>!c.invitation);
  const invites=choices.filter(c=>c.invitation);
  return <section aria-label="Choose a workspace" className="rounded-3xl border border-indigo/10 bg-white p-5 text-left text-indigo shadow-sm">
    <h2 className="font-heading text-lg font-bold">Switch workspace</h2>
    <p className="mb-4 mt-1 text-xs leading-5 text-indigo/70">Switching clears unsent forms and quotes in this tab.</p>
    <div className="space-y-2">
      {[{id:"personal",name:"Personal",role:"My wallet",status:"verified"},...companies].map(c=>
        <button key={c.id} type="button" disabled={busy} aria-pressed={active===c.id} onClick={()=>select(c.id)}
          className={"flex w-full items-center gap-3 rounded-2xl border p-3 text-left "+(active===c.id?"border-indigo bg-indigo text-white":"border-indigo/10 bg-white text-indigo hover:bg-ivory")}>
          <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold "+(active===c.id?"bg-white/15":"bg-indigo/5")}>
            {c.id==="personal"?<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/></svg>:c.name.split(" ").slice(0,2).map(w=>w[0]).join("").toUpperCase()}
          </span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{c.name}</span>
            <span className="block text-xs capitalize opacity-80">{c.role} · NGN{c.status!=="verified"?" · "+c.status:""}</span></span>
          {active===c.id?<span className="rounded-full bg-white/15 px-2 py-1 text-xs">Current</span>:<span aria-hidden="true">→</span>}
        </button>)}
    </div>
    {invites.length>0 && <h3 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-indigo/60">Invitations</h3>}
    {invites.map(c=><div className="mt-2 rounded-2xl bg-ivory p-4" key={c.invitation}>
      <p className="break-words text-sm font-semibold">{c.name}</p>
      <p className="mt-1 text-xs leading-5">Join as <strong>{c.role}</strong> · Expires {new Date(c.expires!).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Africa/Lagos"})} WAT</p>
      <button type="button" disabled={busy} onClick={()=>accept(c)} className="mt-3 w-full rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">Accept {c.role} role</button>
      {decline&&<button type="button" disabled={busy} className="mt-2 min-h-11 w-full font-semibold text-indigo" onClick={()=>decline(c)}>Decline invitation</button>}
    </div>)}
    {!companies.some(c=>c.role==="owner") && <button disabled={busy} type="button" className="mt-4 text-sm font-semibold underline" onClick={()=>select("apply")}>Register a business</button>}
  </section>;
}

export default function WorkspaceSwitcher({children}:{children?:ReactNode}) {
  const business=children!==undefined;
  const [options,setOptions]=useState<Options>();
  const [active,setActive]=useState<string|null>(business?null:"personal");
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    const ctrl=new AbortController();
    const restore=(e:PageTransitionEvent)=>{if(e.persisted) window.location.reload();};
    window.addEventListener("pageshow",restore);
    const timeout=window.setTimeout(()=>{ctrl.abort();setError("Workspace loading timed out.");},15000);
    fetch("/api/workspaces",{cache:"no-store",signal:ctrl.signal}).then(async res=>{
      if(res.status===401){setError("Your session expired. Sign in again.");return;}
      if (!res.ok) throw new Error();
      const data:Options=await res.json();
      if (ctrl.signal.aborted) return;
      if (business) {
        let saved:string|null=null;
        try{saved=sessionStorage.getItem("konek.workspace."+data.user);}catch{ /* user can still open an unambiguous workspace */ }
        const choices=data.choices.filter(c=>!c.invitation);
        const selected=choices.find(c=>c.id===saved)?.id;
        const apply=saved==="apply" && !choices.some(c=>c.role==="owner");
        const id=selected??(apply?"apply":saved?null:choices.length===1?choices[0].id:!data.choices.length?"apply":null);
        if(id==="apply"&&location.pathname!=="/business"){location.replace("/business");return;}
        setActive(id);setOpen(!id);
      }
      setOptions(data);
    }).catch(()=>{if(!ctrl.signal.aborted) setError("Could not load workspaces. Refresh to try again.");}).finally(()=>clearTimeout(timeout));
    return ()=>{clearTimeout(timeout);ctrl.abort();window.removeEventListener("pageshow",restore);};
  },[business]);
  function select(id:string) {
    if(id===active){setOpen(false);return;}
    if(!options) return;
    try {
      const key="konek.workspace."+options.user;
      if(id==="personal") sessionStorage.removeItem(key); else sessionStorage.setItem(key,id);
      const deep=business&&!active&&id!=="apply"&&location.pathname.startsWith("/business/");
      window.location.replace(id==="personal"?"/home":deep?location.pathname:"/business");
    } catch {setError("Allow tab storage to switch workspaces.");}
  }
  async function decline(c:Choice) {
    if(!c.invitation||busy||!window.confirm("Decline the invitation to "+c.name+"? You’ll need another invitation to join."))return;
    setBusy(true);
    setError("");
    try {
      const res=await fetch("/api/workspaces",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"decline",invitation:c.invitation,role:c.role})});
      if(!res.ok||!(await res.json()).declined)throw new Error();
      if(business&&!active){select("personal");return;}
      setOptions(prev=>prev&&({...prev,choices:prev.choices.filter(x=>x.invitation!==c.invitation)}));
    }catch{setError("Could not decline. Refresh to check whether the invitation changed.");}
    finally{setBusy(false);}
  }
  async function accept(c:Choice) {
    setBusy(true);
    try {
      const res=await fetch("/api/workspaces",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({invitation:c.invitation,role:c.role})});
      if(!res.ok) throw new Error();
      select((await res.json()).business);
    } catch { setError("Could not accept. Check verification or request a fresh invitation."); }
    finally {setBusy(false);}
  }
  const company=options?.choices.find(c=>c.id===active && !c.invitation);
  const count=options?.choices.filter(c=>c.invitation).length??0;
  return <>
    <div className={business && company?"lg:pl-[264px]":""}>
      <div className="mx-auto max-w-lg px-5 py-2 text-indigo">
        {options && <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-indigo/10 bg-white px-4 py-3 text-left text-sm font-semibold">
          <span className="truncate">{company?.name??(active==="personal"?"Personal":active==="apply"?"Business registration":"Select workspace")} · NGN</span>
          <span className="shrink-0 text-xs">{count?count+" invited · ":""}Switch ▾</span>
        </button>}
        {!options && !error && business && <p role="status">Loading workspaces…</p>}
        {open && options && <div className="mt-2"><WorkspaceMenu choices={options.choices} active={active} select={select} accept={accept} decline={decline} busy={busy}/></div>}
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error} <button className="underline" onClick={()=>location.reload()}>Retry</button></p>}
      </div>
    </div>
    {business && options && active && <div data-business-scope={active} data-registration={options.registration?"enabled":"paused"} data-workspace-user={options.user} key={active}>{children}</div>}
  </>;
}
