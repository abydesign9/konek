"use client";

import {useAssisted,useBooks} from "@/components/BooksFlag";
import { businessFetch } from "@/lib/business/scopedFetch";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import BusinessStart from "./BusinessStart";
import VerificationStatus from "./VerificationStatus";
import {BusinessPerformance} from "./BusinessPerformance";
import {useActiveWorkspace} from "@/components/WorkspaceSwitcher";
import { BusinessWallet } from "./BusinessWallet";
import { BusinessShell, BizIcons } from "@/components/BusinessShell";

function CreateTask({name,team}:{name:string;team:boolean}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [filter,setFilter]=useState("");
  const tasks=[
    ["New invoice","Bill a customer","Sales","books?view=Sales&new=invoice"],
    ["New quotation","Send a price for approval","Sales","books?view=Sales&new=quote"],
    ["New customer","Save a business or an individual","Sales","books?view=Contacts&new=customer"],
    ["Record expense","Record business spending","Spending","books?view=Expenses&new=expense"],
    ["Purchase order","Request goods","Inventory","books?view=Purchases&new=purchase"],
    ...(team?[["Invite a teammate","Choose a team role","Team","settings#team"]]:[]),
    ["Record sale","Create a sales order","Sales","books?view=Sales&new=order"],
    ["New product","Add a product or service","Inventory","books?view=Inventory&new=item"],
    ["New supplier","Save a supplier","Spending","books?view=Contacts&new=supplier"]
  ].filter(task=>task.slice(0,3).join(" ").toLowerCase().includes(filter.toLowerCase().trim()));
  return <>
    <button className="rv-ctl" type="button" aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}>Create</button>
    <dialog ref={dialog} aria-labelledby="create-title" onClose={()=>setFilter("")}
      className="m-auto w-full max-w-xl rounded-2xl bg-slate-50 p-4 text-left text-indigo backdrop:bg-indigo/40">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-widest">Workspace</span>
        <button type="button" className="rv-ctl" onClick={()=>dialog.current?.close()}>← Back</button>
      </div>
      <h2 id="create-title" className="mt-2 text-2xl font-bold">Create something</h2>
      <p className="mb-4 mt-1 break-words text-sm">Choose a task for {name}.</p>
      <div className="rounded-2xl border bg-white p-4">
        <input aria-label="Filter tasks" placeholder="Filter these records" value={filter} onChange={e=>setFilter(e.target.value)}
          className="mb-2 w-full rounded-xl border px-3 py-3 text-base"/>
        {tasks.map(([title,description,group,path])=>
          <Link key={path} href={"/business/"+path} onClick={()=>dialog.current?.close()}
            className="flex items-center gap-3 border-b py-3 text-sm last:border-0 hover:bg-slate-50">
            <span aria-hidden className="rounded-xl p-2 text-xs font-bold" style={{background:"var(--pale)",color:"var(--accent)"}}>{title.split(" ").filter(x=>x!=="a").map(x=>x[0]).slice(0,2).join("").toUpperCase()}</span>
            <span className="min-w-0 flex-1"><strong>{title}</strong>
              <span className="mb-1 block text-xs">{description}</span>
              <span className="rounded-md px-2 py-1 text-xs font-semibold" style={{background:group==="Spending"?"#fff2d9":"var(--pale)",color:group==="Spending"?"#764311":"var(--accent)"}}>{group}</span>
            </span><span aria-hidden>›</span>
          </Link>)}
        {!tasks.length&&<p role="status" className="py-3 text-sm">No matching tasks. <button type="button" className="underline" onClick={()=>setFilter("")}>Clear filter</button></p>}
      </div>
    </dialog>
  </>;
}

interface Business {
  id: string;
  legal_name: string;
  brand_name:string|null;
  business_type: string;
  kyb_status: string;
  management_only?:boolean;
}

interface Batch {
  id: string;
  purpose: string;
  total_items: number;
  total_amount_minor: string;
  status: string;
  created_at: string;
}

interface Reports {
  monthMinor: number;
  byService: { service_type: string; delivered: string; failed: string }[];
}

function naira(minor: number | string) {
  return `₦${(Number(minor) / 100).toLocaleString()}`;
}

function KpiCard({ label, value, Icon }: { label: string; value: string; Icon: (p: { className?: string }) => React.JSX.Element }) {
  return (
    <div className="raviion-card-shadow min-w-0 rounded-2xl bg-white p-4 sm:p-5 xl:relative">
      <div className="xl:absolute xl:right-4 xl:top-4 mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-indigo/10">
        <Icon className="h-[18px] w-[18px] text-indigo" />
      </div>
      <p className="break-words font-heading text-lg font-bold text-indigo sm:text-2xl xl:pr-8 xl:text-xl">{value}</p>
      <p className="mt-1 text-sm text-text-secondary">{label}</p>
    </div>
  );
}

export function OverviewClient({commerce=false}:{commerce?:boolean}) {
  const {show}=useActiveWorkspace();
  const books=useBooks(),assisted=useAssisted();
  const [business, setBusiness] = useState<Business | null | undefined>(undefined);
  const [reviews,setReviews]=useState<{product:string;status:string}[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [recurringCount, setRecurringCount] = useState(0);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [reports, setReports] = useState<Reports | null>(null);

  const [loadError,setLoadError]=useState("");
  const [tools,setTools]=useState("Loading reports…");
  function load() {
    businessFetch("/api/business/me",{signal:AbortSignal.timeout(15000)})
      .then((res) => {if (!res.ok) throw new Error(String(res.status));return res.json();})
      .then((data) => {
        const scoped=document.querySelector<HTMLElement>("[data-business-scope]")?.dataset.businessScope;
        if (scoped!=="apply" && data.business?.id!==scoped) throw new Error("403");
        setBusiness(data.business);
        setRole(data.role);
        setReviews(data.reviews??[]);
        if(data.business?.kyb_status==="verified")loadTools();
      }).catch(e=>setLoadError(e.message==="403"?"This workspace is unavailable. Check your access or choose another workspace.":"Could not load your business. Check your connection and try again."));
  }
  async function loadTools() {
    try {
      const r=await businessFetch("/api/business/reports?view=overview",{signal:AbortSignal.timeout(15000)});
      if(!r.ok)throw Error(String(r.status));
      const summary=await r.json();
      setEmployeeCount(summary.employeeCount);setRecurringCount(summary.recurringCount);
      setBatches(summary.batches);setReports(summary);setTools("");
    } catch(e){
      setTools(e instanceof Error&&e.message==="403"?"Your role cannot view all business reports.":"Couldn’t load business activity.");
    }
  }

  useEffect(load, []);

  async function apply(body:object) {
    const actor=document.querySelector<HTMLElement>("[data-workspace-user]")?.dataset.workspaceUser??"";
    const res=await businessFetch("/api/business/apply",{method:"POST",headers:{"Content-Type":"application/json","x-raviion-applicant":actor},body:JSON.stringify(body)});
    const created=await res.json();
    if (!res.ok) throw new Error(created.error??"Registration unavailable.");
    const user=document.querySelector<HTMLElement>("[data-workspace-user]")?.dataset.workspaceUser;
    if(user===actor){try{sessionStorage.setItem("konek.workspace."+actor,created.businessAccountId);}catch{ /* The workspace picker can restore access. */ }}
    window.location.replace("/business");
  }

  if (loadError) return <main role="alert" className="mx-auto max-w-lg p-6 text-indigo">{loadError} <button type="button" className="underline" onClick={()=>{setLoadError("");load();}}>Retry</button> or <a className="underline" href="/business">return home</a>.</main>;
  if (business === undefined) return <main role="status" className="min-h-screen bg-ivory p-5 text-indigo">Loading your business…</main>;

  if(!business)return <BusinessStart owner={document.querySelector<HTMLElement>("[data-workspace-user]")?.dataset.workspaceUser??""} submit={apply}/>;

  if(business.management_only&&business.kyb_status==="pending")return <BusinessShell businessName={business.brand_name||business.legal_name}>
    <section className="mx-auto max-w-3xl rounded-3xl bg-white p-7">
      <p className="text-sm font-bold">Trading name · Management workspace</p>
      <h1 className="my-3 text-3xl font-bold">{business.brand_name}</h1>
      <p>Verified personal name · {business.legal_name}</p>
      <p className="my-4">Your trading name is for business records. Financial services require separate approval. No business receiving account has been opened.</p>
      {books&&<div className="flex flex-wrap gap-4"><Link className="rounded-xl bg-indigo p-4 text-white" href="/business/books">Open business books</Link>
      {assisted&&<Link className="rounded-xl border p-4 font-bold" href="/business/registration">Register your business with CAC</Link>}</div>}
    </section></BusinessShell>;
  if (business.kyb_status!=="verified") return <BusinessShell businessName={business.legal_name}>
    {assisted&&business.kyb_status==="pending"&&<Link className="mx-auto mb-4 block max-w-lg rounded-xl bg-indigo p-4 text-center text-white" href="/business/registration">Submit verification documents</Link>}
    <VerificationStatus name={business.legal_name} status={business.kyb_status}/>
  </BusinessShell>;

  const deliveredTotal = reports?.byService.reduce((s, r) => s + Number(r.delivered), 0) ?? 0;
  const failedTotal = reports?.byService.reduce((s, r) => s + Number(r.failed), 0) ?? 0;
  const successRate = deliveredTotal + failedTotal > 0 ? (deliveredTotal / (deliveredTotal + failedTotal)) * 100 : 100;

  return (
    <BusinessShell businessName={business.legal_name}>
      <div className="mx-auto max-w-6xl studio-home">
        <div className="rv-head"><div><p className="studio-kicker">WORKSPACE / {role}</p><h1>{business.brand_name||business.legal_name}</h1>
          {business.brand_name&&<p>Registered as {business.legal_name}</p>}</div>
          <div className="rv-actions">{assisted&&<Link className="rv-ctl primary" href="/business/registration#services">+ New CAC application</Link>}{show&&<button type="button" className="rv-ctl" onClick={show}>Switch</button>}
            {books&&["admin","owner","finance","preparer"].includes(role||"")&&<>
             <CreateTask key={business.id} name={business.brand_name||business.legal_name} team={role==="owner"||role==="admin"}/>
             <Link className="rv-ctl" href="/business/books">Accounting →</Link>
            </>}
          </div>
        </div>
        {books&&["owner","finance","admin","preparer"].includes(role||"")&&<nav aria-label="Quick actions" className="task-strip grid grid-cols-2 gap-3 mt-4 lg:grid-cols-4">
          <Link href="/business/books?view=Sales&new=invoice"><BizIcons.Invoice/><span>New invoice<small>Bill a customer</small></span></Link>
          <Link href="/business/books?view=Sales&new=order"><BizIcons.Reports/><span>Record a sale<small>Create an order</small></span></Link>
          <Link href="/business/books?view=Expenses&new=expense"><BizIcons.Vendors/><span>Add expense<small>Track spending</small></span></Link>
          <Link href="/business/books?view=Sales&new=quote"><BizIcons.Invoice/><span>New quote<small>Send an estimate</small></span></Link>
        </nav>}
        {reviews.length>0 && <section className="mt-5 rounded-2xl bg-white p-5 text-indigo">
          <h2 className="font-heading font-semibold">Product reviews</h2>
          {reviews.map(r=><div className="mt-3 flex flex-wrap justify-between gap-2 text-sm capitalize" key={r.product}>
            <span>{r.product.replaceAll("_"," ")}</span><span className="font-semibold">{r.status}</span>
          </div>)}
          <p className="mt-3 text-xs text-indigo/70">Service availability and limits still apply after approval.</p>
        </section>}
        <BusinessWallet training={commerce&&role==="owner"} name={business.brand_name||business.legal_name} performance={books&&["owner","finance","finance_viewer","admin","preparer","approver"].includes(role||"")?<BusinessPerformance/>:null}>
        <section className="mt-5 min-w-0 rounded-2xl bg-white p-4 raviion-card-shadow xl:mt-0 xl:p-5">
          <h2 className="mb-4 text-base font-bold text-indigo">Business tools</h2>
          <div className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-6 xl:grid-cols-3 xl:gap-3">
            {[
              ...(books?[
                {href:"books?view=Sales",label:"Sales",Icon:BizIcons.Reports},
                {href:"books?view=Expenses",label:"Expenses",Icon:BizIcons.Invoice},
                {href:"books?view=Inventory",label:"Inventory",Icon:BizIcons.Vendors},
                {href:"books?view=Contacts",label:"Customers",Icon:BizIcons.Employees},
                {href:"books?view=Contacts&kind=supplier",label:"Suppliers",Icon:BizIcons.Vendors},
                ...(["owner","finance","approver"].includes(role||"")?[{href:"books?view=Payroll",label:"Payroll",Icon:BizIcons.Distributions}]:[]),
                {href:"books?view=Sales&kind=invoice",label:"Invoices",Icon:BizIcons.Invoice},
                {href:"books?view=Reports",label:"Reports",Icon:BizIcons.Reports},
                {href:"employees",label:"Team",Icon:BizIcons.Employees}
              ]:[
              ...(commerce ? [{href:"commerce", label:"Invoices & payroll", Icon:BizIcons.Invoice}] : []),
              {href:"cards", label:"Business cards", Icon:BizIcons.Cards},
              {href:"vendors", label:"Pay vendors", Icon:BizIcons.Vendors},
              {href:"employees", label:role==="owner" || role==="admin" ? "Manage team" : "Team directory", Icon:BizIcons.Employees},
              {href:"distributions", label:"Send benefits", Icon:BizIcons.Distributions},
              {href:"recurring", label:"Recurring", Icon:BizIcons.Recurring},
              ...(!commerce ? [{href:"reports", label:"Reports", Icon:BizIcons.Reports}] : []),
              ])
            ].filter(({href})=>!["distributions","recurring"].includes(href)||["owner","finance","admin","hr"].includes(role||"")).map(({href,label,Icon}) => (
              <Link key={href} href={`/business/${href}`} className="rounded-xl border border-indigo/15 bg-white py-3 hover:border-indigo/40 flex min-w-0 flex-col items-center gap-2 text-center text-xs font-semibold text-indigo focus-visible:outline-offset-2 xl:hover:bg-indigo/5">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-indigo/5"><Icon className="h-6 w-6" /></span>
                {label}
              </Link>
            ))}
          </div>
        </section>
        </BusinessWallet>
        <div className="mt-6 flex items-center justify-between gap-2">
          <h2 className="font-bold text-indigo">Team activity</h2>
          {commerce && <Link href="/business/reports" className="py-2 text-sm font-semibold text-indigo">Reports →</Link>}
        </div>

        {tools?<p role="status" className="my-4 text-sm">{tools} {!tools.endsWith("…")&&<button className="underline" onClick={loadTools}>Retry</button>}</p>:<>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <KpiCard label="Employees" value={employeeCount.toLocaleString()} Icon={BizIcons.Employees} />
          <KpiCard label="Delivered from this month’s batches" value={naira(reports?.monthMinor ?? 0)} Icon={BizIcons.Distributions} />
          <KpiCard label="Recurring benefits" value={recurringCount.toLocaleString()} Icon={BizIcons.Recurring} />
          <KpiCard label="Delivery success" value={deliveredTotal+failedTotal ? `${successRate.toFixed(1)}%` : "No deliveries"} Icon={BizIcons.Reports} />
        </div>

        </>}
        <div className="mt-8 flex items-center justify-between xl:mt-6">
          <h2 id="activity" className="scroll-mt-24 font-heading text-base font-bold text-indigo">Recent activity</h2>
          <Link href="/business/distributions" className="text-sm font-semibold text-indigo hover:underline">
            View all →
          </Link>
        </div>
        <div className="raviion-card-shadow mt-3 divide-y divide-border-soft rounded-2xl bg-white">
          {!tools&&batches.length === 0 && (
            <p className="px-5 py-8 text-center text-sm text-text-secondary">
              No distributions yet. Create your first employee benefit to get started.
            </p>
          )}
          {batches.slice(0, 5).map((b) => (
            <div key={b.id} className="flex items-center gap-3 px-4 py-4 xl:grid xl:grid-cols-[2rem_minmax(0,2fr)_1fr_1fr_1fr] xl:px-5">
              <span
                aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  b.status === "completed" ? "bg-raviion-green/15 text-raviion-green" : "bg-gold/15 text-gold"
                }`}
              >
                {b.status === "completed" ? "✓" : "…"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-indigo">{b.purpose}</p>
                <p className="text-xs text-text-secondary xl:hidden">{b.total_items} {b.total_items === 1 ? "employee" : "employees"}</p>
              </div>
              <p className="hidden text-sm text-text-secondary xl:block">{b.total_items} {b.total_items === 1 ? "employee" : "employees"}</p>
              <span className="sr-only text-sm font-medium capitalize text-indigo xl:not-sr-only">{b.status.replaceAll("_", " ")}</span>
              <p className="max-w-[45%] break-all text-right text-sm font-semibold tabular-nums text-indigo xl:max-w-none">{naira(b.total_amount_minor)}</p>
            </div>
          ))}
        </div>

      </div>
    </BusinessShell>
  );
}
