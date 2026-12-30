"use client";

import {useAssisted,useBooks} from "@/components/BooksFlag";
import {PortalDrawer} from "./PortalDrawer";
import {useActiveWorkspace} from "./WorkspaceSwitcher";
import {useSearchParams} from "next/navigation";
import { useEffect,useRef,useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

// Business console shell — deliberately its own visual language, distinct
// from both the customer app's mobile-first bottom-nav chrome and the
// internal admin ops dashboard. A business owner is closer to a Stripe
// Dashboard / Notion user than either of those: fixed left sidebar,
// generous whitespace, one concern per screen instead of everything
// stacked on a single page.
type IconProps = { className?: string };

function NavIcon({ path, className }: { path: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={path} />
    </svg>
  );
}

export const BizIcons = {
  Invoice: (p: IconProps) => <NavIcon {...p} path="M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM9 8h6M9 12h4" />,
  Overview: (p: IconProps) => <NavIcon {...p} path="M3 12h4v8H3zM10 4h4v16h-4zM17 8h4v12h-4z" />,
  Employees: (p: IconProps) => <NavIcon {...p} path="M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11ZM2.7 19.5c.8-3.4 3.3-5.3 6.3-5.3s5.5 1.9 6.3 5.3M16.5 5a3 3 0 0 1 0 6M18.5 14.6c2.1.4 3.4 1.9 4 4.3" />,
  Distributions: (p: IconProps) => <NavIcon {...p} path="M4 12h9M4 12l3.5-3.5M4 12l3.5 3.5M20 6h-9M20 6l-3.5-3.5M20 6l-3.5 3.5M4 18h16" />,
  Cards: (p: IconProps) => <NavIcon {...p} path="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7ZM3 10h18M7 15h4" />,
  Vendors: (p: IconProps) => <NavIcon {...p} path="M4 21V9l8-5 8 5v12M9 21v-6h6v6M4 9h16" />,
  Recurring: (p: IconProps) => <NavIcon {...p} path="M20 11a8 8 0 1 0-2.3 5.6M20 5v6h-6" />,
  Campaigns: (p: IconProps) => <NavIcon {...p} path="M4 4v16M4 5h13l-2.5 3.5L17 12H4" />,
  Reports: (p: IconProps) => <NavIcon {...p} path="M4 20V10M10 20V4M16 20v-7M4 20h16" />,
  Api: (p: IconProps) => <NavIcon {...p} path="m8 6-5 6 5 6M16 6l5 6-5 6M13.5 4l-3 16" />,
  Settings: (p: IconProps) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={p.className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  ),
  Menu: (p: IconProps) => <NavIcon {...p} path="M3 6h18M3 12h18M3 18h18" />,
  Logout: (p: IconProps) => <NavIcon {...p} path="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  Back: (p: IconProps) => <NavIcon {...p} path="M19 12H5M12 19l-7-7 7-7" />,
};

type Destination={label:string;href:string;Icon:typeof BizIcons.Invoice;group:string;sub?:[string,string][]};
function useBusinessNav(){
 const enabled=useBooks(),cac=useAssisted();
 const {company}=useActiveWorkspace();
 const role=company?.role??"",review=["owner","finance","approver"].includes(role);
 const edit=["owner","finance","admin","preparer"].includes(role);
 const books=enabled&&(review||edit||role==="finance_viewer");
 const entries:Destination[]=[];
 const add=(label:string,path:string,Icon:Destination["Icon"],group="",sub?:[string,string][])=>{
   entries.push({label,href:"/business"+path,Icon,group,sub});
 };
 add("Dashboard","",BizIcons.Overview);
 add("Accounts","#accounts",BizIcons.Vendors,"",[["Wallet","/business#accounts"],["Wallet activity","/business#wallet-activity"],["Receiving accounts","/business#receive"]]);
 add("Cards","/cards",BizIcons.Cards);
 if(books){
  add("Sales","/books?view=Sales",BizIcons.Reports,"Business",[
    ["Sales overview","/business/books?view=Sales"],["Quotations","/business/books?view=Sales&kind=quote"],["Orders","/business/books?view=Sales&kind=order"]]);
  add("Invoices","/books?view=Sales&kind=invoice",BizIcons.Invoice,"Business",[
    ...(edit?[["New invoice","/business/books?view=Sales&new=invoice"] as [string,string]]:[]),
    ["Invoice register","/business/books?view=Sales&kind=invoice"],
    ["Layouts","/business/books?view=Sales&kind=invoice&layouts=1"]]);
  add("Customers","/books?view=Contacts",BizIcons.Employees,"Business",[
   ["All contacts","/business/books?view=Contacts"],["Suppliers","/business/books?view=Contacts&kind=supplier"]]);
  add("Expenses","/books?view=Expenses",BizIcons.Invoice,"Business");
  add("Inventory","/books?view=Inventory",BizIcons.Vendors,"Business",[
   ["Items and services","/business/books?view=Inventory"],["Purchase orders","/business/books?view=Purchases"]]);
 }
 add("People","/employees",BizIcons.Employees,"Operations",[
   ["Employees","/business/employees"],...(["owner","admin"].includes(role)?[["Team access","/business/settings#team"] as [string,string]]:[]),...(books&&review?[["Payroll","/business/books?view=Payroll"] as [string,string],
   ["Commissions","/business/books?view=Commissions"] as [string,string]]:[]),
   ["Staff benefits","/business/distributions"],["Recurring benefits","/business/recurring"]]);
 if(books&&review)add("Bulk payments","/books?view=Bulk%20payments",BizIcons.Distributions,"Operations",[
   ["Payment batches","/business/books?view=Bulk%20payments"],["Approval limits","/business/books?view=Approvals"],["Reconciliation","/business/books?view=Reconciliation"]]);
 add("Reports",books?"/books?view=Reports":"/reports",BizIcons.Reports,"Operations",[
   ...(books?[["Projects and financial reports","/business/books?view=Reports"] as [string,string],["Analytics","/business/books?view=Analytics"] as [string,string]]:[]),
   ["Team reports","/business/reports"]]);
 if(cac)add("CAC registration","/registration",BizIcons.Invoice,"Operations");
 add("Invoices & payroll","/commerce",BizIcons.Distributions,"Operations");
 add("Suppliers & vendors","/vendors",BizIcons.Vendors,"Operations");
 add("Campaigns","/campaigns",BizIcons.Campaigns,"Operations");
 if(books)add("Business books","/books",BizIcons.Invoice,"Workspace",[["Summary","/business/books"],["Organisation","/business/books?view=Organisation"],["Notifications","/business/books?view=Notifications"],["Activity","/business/books?view=Activity"]]);
 add("Security","/security",BizIcons.Settings);
 add("Billing","/billing",BizIcons.Invoice);
 add("Settings","/settings",BizIcons.Settings,"Workspace",[
   ["Business settings","/business/settings"],["Profile & security","/business/security"],["Verification","/business/settings#verification"],["Workspace activity","/business/security#activity"],["Plan & billing","/business/billing"],["Developer tools","/business/api"],
   ...(books&&role==="owner"?[["Document preferences","/business/books?view=Preferences"] as [string,string]]:[])]);
 const combine=(label:string,names:string[],extra:[string,string][]=[]):Destination[]=>{
   const members=names.flatMap(k=>entries.filter(x=>x.label===k));
   if(!members.length)return [];
   const links=members.flatMap(x=>x.sub??[[x.label,x.href] as [string,string]]);
   const sub=[...extra,...links].filter((x,i,list)=>list.findIndex(y=>y[1]===x[1])===i);
   return [{...members[0],label,group:"",sub,href:sub[0][1]}];
 };
 add("Help & rewards","/rewards",BizIcons.Campaigns,"",[["Help & support","/business/support"],["Referral","/business/rewards"]]);
 return [
   ...entries.filter(x=>x.label==="Dashboard"),
   ...combine("Money",["Accounts","Cards","Bulk payments"]),
   ...entries.filter(x=>["Sales","Invoices","Customers","Inventory","Expenses"].includes(x.label)),
   ...combine("Books",["Business books","Suppliers & vendors"],books?[
    ["Overview","/business/books"],["Ledger","/business/books?view=Ledger"],["Sales","/business/books?view=Sales"],["Purchases","/business/books?view=Purchases"]]:[]),
   ...combine("People & payroll",["People","Invoices & payroll"]),
   ...entries.filter(x=>["Reports","Campaigns","Security","Billing"].includes(x.label)),
   ...entries.filter(x=>["CAC registration","Settings","Help & rewards"].includes(x.label))
 ];
}
const nextTools:Record<string,string[]>={
 employees:["Payroll","Staff benefits","Team access","Commissions"],
 distributions:["Employees","Recurring benefits","Campaigns","Reports"],
 recurring:["Staff benefits","Employees","Campaigns"],
 campaigns:["Staff benefits","Reports","Customers"],
 cards:["Billing & fees","Workspace activity","Security"],
 commerce:["Invoices","Payroll","Approvals","Suppliers & vendors"],
 reports:["Sales","Inventory","Staff benefits","Campaigns","Billing & fees"],
 registration:["Team and settings","Workspace activity"],
 vendors:["Suppliers","Purchase orders","Expenses","Accounts"],
 security:["Team access","Workspace activity"],
 settings:["Security","Billing & fees","Developer tools"],
 billing:["Workspace activity","Cards","Reports"],api:["Security","Workspace activity"]
};
function RelatedTools({path,entries}:{path:string;entries:Destination[]}){
 const wanted=nextTools[path.split("/")[2]];
 if(!wanted)return null;
 const available=new Map(entries.flatMap(d=>[[d.label,d.href] as [string,string],...(d.sub??[])]));
 available.set("Team and settings","/business/settings");available.set("Billing & fees","/business/billing");available.set("Accounts","/business#accounts");
 const links=wanted.filter(k=>available.has(k));
 if(!links.length)return null;
 return <section className="rv-surface rv-related no-print mt-6"><h2>Related actions</h2>
  <nav aria-label="Related actions" className="rv-links mt-3">{links.map(k=><Link key={k} href={available.get(k)!}>{k} →</Link>)}</nav></section>;
}
function BusinessNav({name,entries,close}:{name:string;entries:Destination[];close?:()=>void}){
 const pathname=usePathname(),params=useSearchParams();
 const {company,count,show}=useActiveWorkspace();
 const [expanded,expand]=useState<string|null>(null);
 const [error,setError]=useState(false);
 const view=params.get("view");
 const rail=useRef<HTMLDivElement>(null);
 const [anchor,setAnchor]=useState("");
 const route=pathname+(params.toString()?"?"+params.toString():"");
 useEffect(()=>{
   const sync=()=>setAnchor(location.hash);
   sync();
   window.addEventListener("hashchange",sync);
   return ()=>window.removeEventListener("hashchange",sync);
 },[route]);
 const current=pathname==="/business/books"?
   (view==="Payroll"||view==="Commissions"?"People & payroll":
   ["Bulk payments","Approvals","Reconciliation"].includes(view||"")?"Money":
   view==="Preferences"?"Settings":view==="Reports"||view==="Analytics"?"Reports":view==="Sales"?(params.get("kind")==="invoice"||params.get("new")==="invoice"?"Invoices":"Sales"):view==="Contacts"?"Customers":view==="Expenses"||view==="Inventory"?view:"Books"):
   entries.find(x=>x.href===route+anchor&&!x.sub)?.label??entries.find(x=>x.sub?.some(([,url])=>url===route+anchor))?.label??
   entries.find(x=>x.href===pathname||x.sub?.some(([,url])=>url===pathname))?.label;
 const [previousRoute,rememberRoute]=useState(route);
 if(previousRoute!==route){rememberRoute(route);expand(null);}
 useEffect(()=>{
   const box=rail.current;
   if(!box)return;
   const reveal=()=>{
     const active=box?.querySelector(".rv-sub [aria-current]")??box?.querySelector("[aria-current]");
     if(!box||!active)return;
     const bounds=box.getBoundingClientRect(),link=active.getBoundingClientRect();
     if(link.bottom>bounds.bottom||link.top<bounds.top)box.scrollTop+=link.top-bounds.top-bounds.height/2;
   };
   const observer=new ResizeObserver(reveal);
   observer.observe(box);
   const frame=requestAnimationFrame(reveal);
   return ()=>{observer.disconnect();cancelAnimationFrame(frame);};
 },[current,route,anchor]);
 async function logout(){
   try{const res=await fetch("/api/business-account/auth/logout",{method:"POST"});if(!res.ok)throw Error();
     window.location.replace("/business-login");}catch{setError(true);}
 }
 return <nav className="rv-business-nav" aria-label="Business navigation">
   <Link href="/business" onClick={close} className="rv-brand"><Image src="/brand/raviion-v7.svg" alt="" width={37} height={37}/><span>Ravion<small className="rv-subbrand">Business</small></span></Link>
   {show&&<button type="button" className="rv-org" onClick={()=>{close?.();show();}}><span>{name}<small>{company?.role}{count>0?" · "+count+" invited":""}</small></span><span aria-hidden>⌄</span></button>}
   <div className="rv-links-scroll" ref={rail}>
    {entries.map(({label,Icon,href,sub,group},i)=>{
      const on=label===current,opened=expanded===null?on:expanded===label;
      return <div key={label}>
       {group&&group!==entries[i-1]?.group&&<p>{group}</p>}
       <div className="rv-nav-line" data-current={on}>{sub?<button type="button" className="rv-fold" aria-controls={opened?(close?"mobile-":"desktop-")+i:undefined} aria-expanded={opened} onClick={()=>expand(opened?"":label)}>
         <Icon className="h-[18px] w-[18px]"/>{label}<span aria-hidden>›</span>
       </button>:<Link href={href} onClick={close} aria-current={on?"page":undefined}><Icon className="h-[18px] w-[18px]"/>{label}</Link>}</div>
       {sub&&opened&&<div className="rv-sub" id={(close?"mobile-":"desktop-")+i}>{sub.map(([title,url])=><Link key={url} href={url} onClick={()=>{setAnchor(url.includes("#")?"#"+url.split("#")[1]:"");close?.();}}
         aria-current={url===route+anchor?"page":undefined}>{title}</Link>)}</div>}
      </div>;
    })}
   </div>
   <footer>
    <button type="button" onClick={logout}><BizIcons.Logout className="h-4 w-4"/>Sign out</button>
    {error&&<p role="alert">Couldn’t sign out. Retry.</p>}</footer>
 </nav>;
}
export function BusinessShell({businessName,children}:{businessName?:string;children:ReactNode}){
 const {company,show,count}=useActiveWorkspace(),entries=useBusinessNav();
 const name=businessName||company?.name||"Business",path=usePathname();
 const [drawer,setDrawer]=useState(false),[collapsed,collapse]=useState(false);
 const [query,search]=useState(""),[find,setFind]=useState(false);
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{
   const listener=(e:KeyboardEvent)=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();setFind(true);input.current?.focus();}
    if(e.key==="Escape"){setFind(false);search("");input.current?.blur();}
   };
   const clear=()=>{setFind(false);search("");input.current?.blur();setDrawer(false);};
   window.addEventListener("konek:workspace-picker",clear);
   window.addEventListener("keydown",listener);
   return ()=>{window.removeEventListener("keydown",listener);window.removeEventListener("konek:workspace-picker",clear);};
 },[]);
 const matches=[["My account access","/business/security"],...entries.flatMap(x=>[[x.label,x.href],...(x.sub??[])])].filter(([label])=>label.toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="rv-business rv-portal" data-collapsed={collapsed}>
   <aside className="rv-rail rv-fixed-rail"><BusinessNav name={name} entries={entries}/></aside>
   {drawer&&<PortalDrawer label="Business menu" close={()=>setDrawer(false)}><BusinessNav name={name} entries={entries} close={()=>setDrawer(false)}/></PortalDrawer>}
   <div className="rv-stage">
    <header className="rv-top">
     <button className="rv-square" aria-label="Toggle navigation" onClick={()=>matchMedia("(min-width:1024px)").matches?collapse(!collapsed):setDrawer(true)}><BizIcons.Menu className="h-5 w-5"/></button>
     <button type="button" className="rv-mobile-name" onClick={show}>{name}</button>
     <div className="rv-find" data-searching={find} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setFind(false);search("");}}}>
      <button className="rv-square" aria-label="Search business" onClick={()=>{setFind(true);input.current?.focus();}}>
       <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button>
      <input type="search" aria-label="Find business tools" placeholder="Search" ref={input} value={query} onFocus={()=>setFind(true)} onChange={e=>search(e.target.value)}/>
      {!find&&<kbd>⌘ K</kbd>}
      {find&&<div className="rv-results">{!matches.length&&<p>No matching tools</p>}{matches.map(([label,url])=><Link key={label+url} href={url} onClick={()=>{setFind(false);search("");}}>{label}</Link>)}</div>}
     </div>
     {show&&<button type="button" className="rv-switch-org" onClick={show}>{count?count+" invitations":name} ▾</button>}
     <Link className="rv-initial" aria-label="Workspace settings" href="/business/settings">{name.split(/\s+/).map(x=>x[0]).join("").slice(0,2).toUpperCase()}</Link>
    </header>
    <main className="konek-workspace">{children}
    <RelatedTools path={path} entries={entries}/></main>
   </div>
 </div>;
}
