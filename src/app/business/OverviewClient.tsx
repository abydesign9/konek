"use client";
import Image from "next/image";
import { businessFetch } from "@/lib/business/scopedFetch";

import { useEffect, useState } from "react";
import Link from "next/link";
import Registration from "./Registration";
import VerificationStatus from "./VerificationStatus";
import { BusinessWallet } from "./BusinessWallet";
import { BusinessShell, BizIcons } from "@/components/BusinessShell";

interface Business {
  id: string;
  legal_name: string;
  business_type: string;
  kyb_status: string;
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

function KpiCard({ label, value, Icon }: { label: string; value: string; Icon: (p: { className?: string }) => JSX.Element }) {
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
  const [business, setBusiness] = useState<Business | null | undefined>(undefined);
  const [reviews,setReviews]=useState<{product:string;status:string}[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [recurringCount, setRecurringCount] = useState(0);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [reports, setReports] = useState<Reports | null>(null);

  const [loadError,setLoadError]=useState(false);
  function load() {
    businessFetch("/api/business/me")
      .then((res) => {if (!res.ok) throw new Error();return res.json();})
      .then((data) => {
        const scoped=document.querySelector<HTMLElement>("[data-business-scope]")?.dataset.businessScope;
        if (scoped!=="apply" && data.business?.id!==scoped) throw new Error();
        setBusiness(data.business);
        setRole(data.role);
        setReviews(data.reviews??[]);
      }).catch(()=>setLoadError(true));
    businessFetch("/api/business/employees")
      .then((res) => res.json())
      .then((data) => setEmployeeCount((data.employees ?? []).length));
    businessFetch("/api/business/recurring-distributions")
      .then((res) => res.json())
      .then((data) => setRecurringCount((data.schedules ?? []).length));
    businessFetch("/api/business/bulk-batches")
      .then((res) => res.json())
      .then((data) => setBatches(data.batches ?? []));
    businessFetch("/api/business/reports")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setReports(data));
  }

  useEffect(load, []);

  async function apply(body:object) {
    const res=await businessFetch("/api/business/apply",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const created=await res.json();
    if (!res.ok) throw new Error(created.error??"Registration unavailable.");
    const user=document.querySelector<HTMLElement>("[data-workspace-user]")?.dataset.workspaceUser;
    if (user) sessionStorage.setItem("konek.workspace."+user,created.businessAccountId);
    window.location.replace("/business");
  }

  if (loadError) return <main role="alert" className="mx-auto max-w-lg p-6 text-indigo">This workspace is unavailable. Choose another workspace or <a className="underline" href="/home">return home</a>.</main>;
  if (business === undefined) return <main role="status" className="min-h-screen bg-ivory p-5 text-indigo">Loading your business…</main>;

  if (!business && document.querySelector<HTMLElement>("[data-workspace-user]")?.dataset.registration!=="enabled") return <main className="mx-auto max-w-6xl px-5 py-10 text-indigo">
    <section className="grid overflow-hidden rounded-3xl bg-white shadow-sm md:grid-cols-2">
      <div className="p-7 lg:p-14">
        <Image src="/brand/raviion-v7.svg" width={42} height={42} alt="Raviion"/>
        <p className="mt-8 text-sm font-semibold text-[#5144dc]">Raviion Business</p>
        <h1 className="mt-3 font-heading text-4xl font-bold tracking-tight">Your team workspace</h1>
        <p className="my-5 leading-7">Registration is paused. Your existing workspaces remain available. Use the workspace menu above to switch teams or check invitations.</p>
        <Link className="inline-block rounded-xl bg-indigo px-5 py-3 font-semibold text-white" href="/business-solutions">Explore business tools</Link>
        <div className="mt-7 flex flex-wrap gap-5 text-sm font-semibold"><Link href="/home">Personal home</Link><Link href="/support">Get support</Link></div>
      </div>
      <div className="relative min-h-64"><Image src="/landing/raviion_business_day.jpg" fill sizes="(min-width:768px) 50vw,100vw" className="object-cover" alt=""/></div>
    </section>
  </main>;
  if (!business) return <main className="min-h-screen bg-ivory"><Registration submit={apply}/></main>;

  if (business.kyb_status!=="verified") return <BusinessShell businessName={business.legal_name}>
    <VerificationStatus name={business.legal_name} status={business.kyb_status}/>
  </BusinessShell>;

  const deliveredTotal = reports?.byService.reduce((s, r) => s + Number(r.delivered), 0) ?? 0;
  const failedTotal = reports?.byService.reduce((s, r) => s + Number(r.failed), 0) ?? 0;
  const successRate = deliveredTotal + failedTotal > 0 ? (deliveredTotal / (deliveredTotal + failedTotal)) * 100 : 100;

  return (
    <BusinessShell businessName={business.legal_name}>
      <div className="mx-auto max-w-6xl">
        <p className="text-sm text-text-secondary">Business overview</p>
        <h1 className="break-words font-heading text-2xl font-bold text-indigo sm:text-3xl">{business.legal_name}</h1>


        {reviews.length>0 && <section className="mt-5 rounded-2xl bg-white p-5 text-indigo">
          <h2 className="font-heading font-semibold">Product reviews</h2>
          {reviews.map(r=><div className="mt-3 flex flex-wrap justify-between gap-2 text-sm capitalize" key={r.product}>
            <span>{r.product.replaceAll("_"," ")}</span><span className="font-semibold">{r.status}</span>
          </div>)}
          <p className="mt-3 text-xs text-indigo/70">Service availability and limits still apply after approval.</p>
        </section>}
        <BusinessWallet>
        <section className="mt-5 min-w-0 rounded-2xl bg-white p-4 raviion-card-shadow xl:mt-0 xl:p-5">
          <h2 className="mb-4 text-base font-bold text-indigo">Quick actions</h2>
          <div className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-6 xl:grid-cols-3 xl:gap-3">
            {[
              ...(commerce ? [{href:"commerce", label:"Invoices & payroll", Icon:BizIcons.Invoice}] : []),
              {href:"cards", label:"Business cards", Icon:BizIcons.Cards},
              {href:"vendors", label:"Pay vendors", Icon:BizIcons.Vendors},
              {href:"employees", label:role==="owner" || role==="admin" ? "Manage team" : "Team directory", Icon:BizIcons.Employees},
              {href:"distributions", label:"Send benefits", Icon:BizIcons.Distributions},
              {href:"recurring", label:"Recurring", Icon:BizIcons.Recurring},
              ...(!commerce ? [{href:"reports", label:"Reports", Icon:BizIcons.Reports}] : []),
            ].map(({href,label,Icon}) => (
              <Link key={href} href={`/business/${href}`} className="raviion-tile flex min-w-0 flex-col items-center gap-2 text-center text-xs font-semibold text-indigo focus-visible:outline-offset-2 xl:rounded-xl xl:py-1 xl:hover:bg-indigo/5">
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

        <div className="mt-2 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <KpiCard label="Employees" value={employeeCount.toLocaleString()} Icon={BizIcons.Employees} />
          <KpiCard label="Distributed this month" value={naira(reports?.monthMinor ?? 0)} Icon={BizIcons.Distributions} />
          <KpiCard label="Recurring benefits" value={recurringCount.toLocaleString()} Icon={BizIcons.Recurring} />
          <KpiCard label="Delivery success" value={deliveredTotal+failedTotal ? `${successRate.toFixed(1)}%` : "No deliveries"} Icon={BizIcons.Reports} />
        </div>

        <div className="mt-8 flex items-center justify-between xl:mt-6">
          <h2 className="font-heading text-base font-bold text-indigo">Recent activity</h2>
          <Link href="/business/distributions" className="text-sm font-semibold text-indigo hover:underline">
            View all →
          </Link>
        </div>
        <div className="raviion-card-shadow mt-3 divide-y divide-border-soft rounded-2xl bg-white">
          {batches.length === 0 && (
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
