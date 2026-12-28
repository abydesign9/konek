import {AdminTab} from "@/components/AdminAccess";
import Link from "next/link";
import type { ReactNode } from "react";

// Shared building blocks for the layered admin dashboards (server-safe).

export function naira(minor: number): string {
  return `₦${(minor / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export function usd(minor: number): string {
  return `$${(minor / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export function pct(v: number): string {
  return `${(v * 100).toFixed(0)}%`;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8 rv-stat-group">
      <h2 className="mb-3 text-base font-bold text-indigo">{title}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  sub,
  href,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  href?: string;
  tone?: "default" | "good" | "warn" | "bad";
}) {
  const valueClass =
    tone === "good" ? "text-raviion-green" : tone === "warn" ? "text-gold" : tone === "bad" ? "text-red-600" : "text-indigo";
  const inner = (
    <>
      <p className="text-xs font-medium text-text-secondary">{label}</p>
      <p className={`mt-2 break-words font-heading text-lg font-bold leading-tight tracking-tight sm:text-xl ${valueClass}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-text-secondary">{sub}</p>}
    </>
  );
  const className = "rv-stat-tile min-w-0 rounded-2xl border border-border-soft bg-white p-3 raviion-card-shadow sm:p-4" + (href ? " raviion-tile hover:border-indigo/30" : "");
  return href ? (
    <Link href={href} className={className}>
      {inner}
    </Link>
  ) : (
    <div className={className}>{inner}</div>
  );
}

export function TableCard({
  title,
  rows,
  href,
}: {
  title: string;
  rows: { label: string; value: string; sub?: string; href?: string }[];
  href?: string;
}) {
  return (
    <div className="col-span-full min-w-0 rounded-2xl border border-border-soft bg-white p-4 raviion-card-shadow">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-indigo">{title}</p>
        {href && (
          <Link href={href} className="text-xs font-semibold text-raviion-green">
            View all →
          </Link>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-text-secondary">No data yet.</p>
      ) : (
        <div className="flex flex-col">
          {rows.map((r, i) => {
            const content = (
              <div className="flex items-center justify-between border-b border-indigo/5 py-2 last:border-0">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-indigo">{r.label}</p>
                  {r.sub && <p className="text-xs text-text-secondary">{r.sub}</p>}
                </div>
                <p className="ml-3 max-w-[48%] break-all text-right text-sm font-semibold text-indigo">{r.value}</p>
              </div>
            );
            return r.href ? (
              <Link key={i} href={r.href} className="block rounded-lg hover:bg-indigo/5">
                {content}
              </Link>
            ) : (
              <div key={i}>{content}</div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const DASHBOARDS = [
  { key: "executive", label: "Sales overview", href: "/admin/dashboard" },
  { key: "transactions", label: "Transactions", href: "/admin/dashboard/transactions" },
  { key: "fees", label: "Fee revenue", href: "/admin/dashboard/revenue" },
  { key: "products", label: "Product sales", href: "/admin/dashboard/gmv" },
  { key: "ops", label: "Risk & operations", href: "/admin/dashboard/ops" },
  { key: "finance", label: "Finance review", href: "/admin/dashboard/finance" },
  { key: "growth", label: "Growth", href: "/admin/dashboard/growth" },
  { key: "business", label: "Business", href: "/admin/dashboard/business" },
  { key: "agents", label: "Agents", href: "/admin/dashboard/agents" },
  { key: "support", label: "Support", href: "/admin/dashboard/support" },
] as const;

export function DashboardTabs({ active }: { active: (typeof DASHBOARDS)[number]["key"] }) {
  return (
    <nav aria-label="Reports" className="rv-report-tabs">
      {DASHBOARDS.filter(d=>d.key===active||["executive","transactions","fees","products","finance"].includes(d.key)).map(d => (
        <AdminTab key={d.key} href={d.href}><Link href={d.href} aria-current={d.key === active ? "page" : undefined}
          className={`grid min-h-11 min-w-fit whitespace-nowrap flex-1 place-items-center rounded-xl px-3 text-center text-xs font-semibold sm:text-sm ${
            d.key === active ? "bg-indigo text-white" : "text-indigo/70 hover:bg-indigo/5"
          }`}>{d.label}</Link></AdminTab>
      ))}
    </nav>
  );
}
