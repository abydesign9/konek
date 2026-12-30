"use client";

import {createContext,useContext,useEffect,useState,type ReactNode} from "react";

import {businessLogin,loadWorkspaces,selection,stillAuthorised,WorkspaceFailure,type Options,type Choice} from "@/lib/business/workspaceClient";
type Props={choices:Choice[];active:string|null;select:(id:string)=>void;accept:(choice:Choice)=>void;decline?:(choice:Choice)=>void;busy:boolean};

export function WorkspaceMenu({choices,active,select,accept,decline,busy}:Props) {
  const [query,search]=useState("");
  const visible=choices.filter(c=>[c.name,c.role,c.status].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const companies=visible.filter(c=>!c.invitation);
  const invites=visible.filter(c=>c.invitation);
  return <section aria-label="Choose a workspace" className="rounded-3xl border border-indigo/10 bg-white p-5 text-left text-indigo shadow-sm">
    <h2 className="font-heading text-lg font-bold">Choose a business</h2>
    <p className="mb-4 mt-1 text-xs leading-5 text-indigo/70">Switching clears unsent forms and quotes in this tab.</p>
    {(choices.length>3||query)&&<div className="mb-4">
      <label className="block text-sm font-semibold">Find a business or invitation
        <input type="search" className="mt-2 block w-full rounded-xl border p-3 font-normal" value={query} onChange={e=>search(e.target.value)} placeholder="Business name, role or status"/>
      </label>
      <p role="status" className="mt-2 text-sm">{visible.length} of {choices.length} matches {query&&<button type="button" className="underline" onClick={()=>search("")}>Clear search</button>}</p>
    </div>}
    <div className="space-y-2">
      {companies.map(c=>
        <button key={c.id} type="button" disabled={busy} aria-pressed={active===c.id} onClick={()=>select(c.id)}
          className={"flex w-full items-center gap-3 rounded-2xl border p-3 text-left "+(active===c.id?"border-indigo bg-indigo text-white":"border-indigo/10 bg-white text-indigo hover:bg-ivory")}>
          <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold "+(active===c.id?"bg-white/15":"bg-indigo/5")}>
            {c.name.split(" ").slice(0,2).map(w=>w[0]).join("").toUpperCase()}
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
    {!choices.some(c=>!c.invitation&&c.role==="owner") && <button disabled={busy} type="button" className="mt-4 text-sm font-semibold underline" onClick={()=>select("apply")}>Register a business</button>}
  </section>;
}

const ActiveWorkspace=createContext<{company?:Choice;count:number;show?:()=>void}>({count:0});
export const useActiveWorkspace=()=>useContext(ActiveWorkspace);

export default function WorkspaceSwitcher({children}:{children?:ReactNode}) {
  const business=children!==undefined;
  const [options,setOptions]=useState<Options>();
  const [active,setActive]=useState<string|null>(null);
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [target,setTarget]=useState<Choice|null>(null);
  const [leaving,setLeaving]=useState(false);
  const [error,setError]=useState("");
  const [expired,setExpired]=useState(false);
  const [attempt,retry]=useState(0);
  const [unavailable,block]=useState(false);
  useEffect(()=>{
    let closed=false;
    let pending:AbortController|undefined;
    function expire(){
      closed=true;
      pending?.abort();
      setOptions(undefined);setActive(null);setOpen(false);setExpired(true);
      setError("Your session expired. Sign in again.");
    }
    async function refresh(){
      if(closed||pending||(!business&&options))return;
      const ctrl=new AbortController();
      pending=ctrl;
      const timer=window.setTimeout(()=>ctrl.abort(),15000);
      try{
        const next=await loadWorkspaces(ctrl.signal);
        if(closed)return;
        if(options){
          if(!stillAuthorised(options,next,active)){
            setOptions(undefined);setActive(null);setOpen(false);
            setError("Your account or workspace access changed. Check your workspaces again.");
            block(true);return;
          }
        }else if(business){
          let saved:string|null=null;
          try{saved=sessionStorage.getItem("konek.workspace."+next.user);}catch{ /* selection is optional */ }
          const id=selection(next,saved);
          if(id==="apply"&&location.pathname!=="/business"){location.replace("/business");return;}
          setActive(id);setOpen(!id);
          if(!id&&saved)setError("Your previous workspace is unavailable. Choose a workspace below.");
        }
        if(options||!business)setError("");
        block(false);
        setOptions(next);
      }catch(e){
        if(closed)return;
        if(e instanceof WorkspaceFailure&&e.status===401){expire();return;}
        if(e instanceof WorkspaceFailure&&e.status===403){setOptions(undefined);setActive(null);setOpen(false);}
        block(true);
        setError(ctrl.signal.aborted?"Workspace loading timed out. Check your connection and retry.":
          e instanceof WorkspaceFailure?e.message:"Could not load workspaces. Check your connection and retry.");
      }finally{
        clearTimeout(timer);pending=undefined;
      }
    }
    function visible(){if(document.visibilityState==="visible")void refresh();}
    function restore(e:PageTransitionEvent){if(e.persisted)window.location.reload();}
    const interval=business&&options?window.setInterval(visible,30000):undefined;
    if(!expired&&!unavailable&&!options)void refresh();
    if(business&&options&&!expired){
      document.addEventListener("visibilitychange",visible);
      window.addEventListener("focus",visible);
      window.addEventListener("konek:session-expired",expire);
    }
    window.addEventListener("pageshow",restore);
    return ()=>{
      closed=true;pending?.abort();clearInterval(interval);
      document.removeEventListener("visibilitychange",visible);
      window.removeEventListener("focus",visible);
      window.removeEventListener("konek:session-expired",expire);
      window.removeEventListener("pageshow",restore);
    };
  },[business,options,active,attempt,expired,unavailable]);
  function tryAgain(){
    setError("");block(false);retry(n=>n+1);
  }
  async function switchBusiness(next:Choice){
    if(!options||busy)return;
    setBusy(true);setError("");
    try{
      const latest=await loadWorkspaces(AbortSignal.timeout(15000));
      if(!stillAuthorised(options,latest,next.id)||!stillAuthorised(options,latest,active)){
        block(true);setError("Workspace access changed. Reload before switching.");setTarget(null);return;
      }
      sessionStorage.setItem("konek.workspace."+latest.user,next.id);
      setLeaving(true);
      location.replace("/business");
    }catch{setError("Could not verify this workspace. Reload and try again.");}
    finally{setBusy(false);}
  }
  function select(id:string) {
    if(id===active){setTarget(null);setOpen(false);return;}
    const next=options?.choices.find(c=>c.id===id&&!c.invitation);
    if(business&&active&&next){setTarget(next);return;}
    if(!options) return;
    try {
      const key="konek.workspace."+options.user;
      sessionStorage.setItem(key,id);
      const deep=business&&!active&&id!=="apply"&&location.pathname.startsWith("/business/");
      window.location.replace(deep?location.pathname+location.search+location.hash:"/business");
    } catch {

      if(id==="apply"&&location.pathname!=="/business"){setError("Allow tab storage to register a business from this page.");return;}
      setActive(id);setOpen(false);setError("");
    }
  }
  async function decline(c:Choice) {
    if(!c.invitation||busy||!window.confirm("Decline the invitation to "+c.name+"? You’ll need another invitation to join."))return;
    setBusy(true);
    setError("");
    try {
      const res=await fetch("/api/workspaces",{method:"POST",signal:AbortSignal.timeout(15000),headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"decline",invitation:c.invitation,role:c.role})});
      if(res.status===401){setOptions(undefined);setActive(null);setExpired(true);setError("Your session expired.");return;}
      if(!res.ok||!(await res.json()).declined)throw new Error();
      if(!active){location.replace("/business");return;}
      setOptions(prev=>prev&&({...prev,choices:prev.choices.filter(x=>x.invitation!==c.invitation)}));
    }catch{setError("Could not confirm the decline. Refresh to check the invitation.");}
    finally{setBusy(false);}
  }
  async function accept(c:Choice) {
    setBusy(true);
    try {
      const res=await fetch("/api/workspaces",{method:"POST",signal:AbortSignal.timeout(15000),headers:{"Content-Type":"application/json"},body:JSON.stringify({invitation:c.invitation,role:c.role})});
      if(res.status===401){setOptions(undefined);setActive(null);setExpired(true);setError("Your session expired.");return;}
      if(!res.ok) throw new Error();
      select((await res.json()).business);
    } catch { setError("Could not confirm acceptance. Refresh to check your workspaces before trying again."); }
    finally {setBusy(false);}
  }
  const company=options?.choices.find(c=>c.id===active && !c.invitation);
  const count=options?.choices.filter(c=>c.invitation).length??0;
  const portal=business&&!!company;
  if(leaving)return <p role="status" className="p-6">Opening workspace…</p>;
  return <>
    <div className={portal?"rv-workspace-picker":""} hidden={portal&&!open&&!error&&!!options}>

      <div className="mx-auto max-w-lg px-5 py-2 text-indigo">
        {options&&!portal&&<div className="mb-2 flex justify-end gap-4 text-sm font-semibold">
          <a href="/business-account/settings">Account settings</a>
          <button type="button" disabled={busy} onClick={async()=>{
            setBusy(true);
            try{
              const r=await fetch("/api/business-account/auth/logout",{method:"POST"});
              if(!r.ok)throw Error();
              location.replace("/business-login");
            }catch{setBusy(false);setError("Could not sign out. Try again.");}
          }}>Sign out</button>
        </div>}
        {options && !unavailable && <button type="button" aria-expanded={open} onClick={()=>{setTarget(null);setOpen(!open);}}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-indigo/10 bg-white px-4 py-3 text-left text-sm font-semibold">
          <span className="truncate">{company?.name??(active==="apply"?"Business registration":"Select workspace")} · NGN</span>
          <span className="shrink-0 text-xs">{count?count+" invited · ":""}Switch ▾</span>
        </button>}
        {!options && !error && business && <p role="status">Loading workspaces…</p>}
        {open&&portal&&options&&!unavailable&&target&&<section className="rounded-2xl bg-white p-5 shadow-sm" aria-label="Confirm workspace">
          <h2 className="text-lg font-bold">Switch to {target.name}?</h2>
          <p className="my-2 text-sm">You’ll enter as {target.role}. Saved drafts stay with {company.name}.</p>
          <p className="mb-4 text-sm">Unsent changes, search results and revealed card details will close. Payments already submitted stay with the original business. Check their status before trying again.</p>
          <button disabled={busy} className="rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white" onClick={()=>switchBusiness(target)}>{busy?"Checking access…":"Confirm switch"}</button>
          <button disabled={busy} className="p-3 text-sm" onClick={()=>setTarget(null)}>Cancel</button>
        </section>}
        {open && options && !unavailable && !target && <div className="mt-2"><WorkspaceMenu choices={options.choices} active={active} select={select} accept={accept} decline={decline} busy={busy}/>
</div>}
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error} {expired?<a className="underline" href={business?businessLogin(location.pathname):"/login"}>Sign in again</a>:
          <button className="underline" onClick={()=>options?location.reload():tryAgain()}>Retry</button>}</p>}
      </div>
    </div>
    {business && options && active && <div hidden={unavailable} data-business-scope={active} data-registration={options.registration?"enabled":"paused"} data-workspace-user={options.user} key={options.user+":"+active}><ActiveWorkspace.Provider value={{company,count,show:()=>{window.dispatchEvent(new Event("konek:workspace-picker"));setOpen(true);window.scrollTo(0,0);}}}>{children}</ActiveWorkspace.Provider></div>}
  </>;
}
