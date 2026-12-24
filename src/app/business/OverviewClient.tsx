"use client";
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
    <div className="raviion-card-shadow rounded-2xl bg-white p-5">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo/10">
        <Icon className="h-[18px] w-[18px] text-indigo" />
      </div>
      <p className="font-heading text-2xl font-bold text-indigo">{value}</p>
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

  if (!business && document.querySelector<HTMLElement>("[data-workspace-user]")?.dataset.registration!=="enabled") return <main className="mx-auto max-w-lg p-6 text-indigo">Registration is paused. Your existing workspaces remain available.</main>;
  if (!business) return <main className="min-h-screen bg-ivory"><Registration submit={apply}/></main>;

  if (business.kyb_status!=="verified") return <BusinessShell businessName={business.legal_name}>
    <VerificationStatus name={business.legal_name} status={business.kyb_status}/>
  </BusinessShell>;

  const deliveredTotal = reports?.byService.reduce((s, r) => s + Number(r.delivered), 0) ?? 0;
  const failedTotal = reports?.byService.reduce((s, r) => s + Number(r.failed), 0) ?? 0;
  const successRate = deliveredTotal + failedTotal > 0 ? (deliveredTotal / (deliveredTotal + failedTotal)) * 100 : 100;

  return (
    <BusinessShell businessName={business.legal_name}>
      {commerce&&<Link className="mb-4 block rounded-2xl bg-indigo p-4 font-bold text-white" href="/business/commerce">Invoices, payroll and contractor payments →</Link>}
      <div className="mx-auto max-w-6xl">
        <p className="text-sm text-text-secondary">Welcome back,</p>
        <h1 className="font-heading text-2xl font-bold text-indigo">{business.legal_name}</h1>
        <p className="mt-1 text-sm text-text-secondary">Manage your workforce connectivity from one place.</p>

        {reviews.length>0 && <section className="mt-5 rounded-2xl bg-white p-5 text-indigo">
          <h2 className="font-heading font-semibold">Product reviews</h2>
          {reviews.map(r=><div className="mt-3 flex justify-between text-sm capitalize" key={r.product}>
            <span>{r.product.replaceAll("_"," ")}</span><span className="font-semibold">{r.status}</span>
          </div>)}
          <p className="mt-3 text-xs text-indigo/70">Service availability and limits still apply after approval.</p>
        </section>}
        <BusinessWallet />

        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <KpiCard label="Employees" value={employeeCount.toLocaleString()} Icon={BizIcons.Employees} />
          <KpiCard label="This Month Distributed" value={naira(reports?.monthMinor ?? 0)} Icon={BizIcons.Distributions} />
          <KpiCard label="Recurring Benefits" value={recurringCount.toLocaleString()} Icon={BizIcons.Recurring} />
          <KpiCard label="Delivery Success" value={deliveredTotal+failedTotal ? `${successRate.toFixed(1)}%` : "No deliveries"} Icon={BizIcons.Reports} />
        </div>

        <div className="mt-8 flex items-center justify-between">
          <h2 className="font-heading text-base font-bold text-indigo">Recent Activity</h2>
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
            <div key={b.id} className="flex items-center gap-3 px-5 py-4">
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  b.status === "completed" ? "bg-raviion-green/15 text-raviion-green" : "bg-gold/15 text-gold"
                }`}
              >
                {b.status === "completed" ? "✓" : "…"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-indigo">{b.purpose}</p>
                <p className="text-xs text-text-secondary">{b.total_items} Employees</p>
              </div>
              <p className="shrink-0 text-sm font-semibold text-indigo">{naira(b.total_amount_minor)}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/business/distributions"
            className="raviion-card-shadow raviion-tile rounded-2xl bg-indigo px-5 py-4 text-white"
          >
            <p className="font-heading text-sm font-bold">Create Employee Benefit</p>
            <p className="mt-1 text-xs text-white/70">Airtime, data or eSIM for your team, right now.</p>
          </Link>
          <Link
            href="/business/employees"
            className="raviion-card-shadow raviion-tile rounded-2xl border border-border-soft bg-white px-5 py-4"
          >
            <p className="font-heading text-sm font-bold text-indigo">Manage Employees</p>
            <p className="mt-1 text-xs text-text-secondary">
              {role === "owner" || role === "admin" ? "Import, add or export your directory." : "View your team's directory."}
            </p>
          </Link>
          <Link
            href="/business/cards"
            className="raviion-card-shadow raviion-tile rounded-2xl border border-border-soft bg-white px-5 py-4"
          >
            <p className="font-heading text-sm font-bold text-indigo">Business cards</p>
            <p className="mt-1 text-xs text-text-secondary">Issue virtual cards for ops, ads and subscriptions.</p>
          </Link>
          <Link
            href="/business/vendors"
            className="raviion-card-shadow raviion-tile rounded-2xl border border-border-soft bg-white px-5 py-4"
          >
            <p className="font-heading text-sm font-bold text-indigo">Vendor transfers</p>
            <p className="mt-1 text-xs text-text-secondary">Save vendors and pay them from the business wallet.</p>
          </Link>
        </div>
      </div>
    </BusinessShell>
  );
}
