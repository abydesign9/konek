import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { gmvByProduct, type Range } from "@/lib/admin/metrics";
import { txnTypeLabel } from "@/lib/format";
import {cash as naira,Metrics,report} from "../Performance";

export const dynamic = "force-dynamic";

const RANGES: { key: Range; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "week", label: "Last 7 days" },
  { key: "mtd", label: "Month to date" },
];

// Drill-down level 1: Product sales. Each row drills into the product's
// network/provider split.
export default async function GmvByProductPage({ searchParams }: { searchParams: { range?: string } }) {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  if(!await roleHasPermission(session.role,"reconciliation.view"))redirect("/admin");
  await logAudit(session.adminUserId,"dashboard_view","dashboard","gmv",{reason:"Staff report"});

  const range: Range = (["today", "yesterday", "mtd", "week"] as const).includes(searchParams.range as Range)
    ? (searchParams.range as Range)
    : "mtd";

  const [slices,rows] = await Promise.all([gmvByProduct(range),report(range)]);
  const total = slices.reduce((s, p) => s + p.gmvMinor, 0);

  return (
    <AdminShell adminEmail={session.email}>
      <p className="mb-4 break-words rounded-xl border border-border-soft bg-white px-4 py-3 text-xs leading-5 text-text-secondary">As of {new Date().toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})} UTC · Internal records only. External settlement and cost feeds unavailable.</p>
      <div className="min-w-0">
        <p className="mb-1 text-xs text-indigo/45">
          <Link href="/admin/dashboard" className="hover:underline">Executive</Link> / GMV
        </p>
        <h1 className="mb-1 font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Product sales</h1>
        <p className="mb-5 text-sm text-text-secondary">
          {naira(total)} across {slices.reduce((s, p) => s + p.txns, 0).toLocaleString()} delivered transactions
        </p>

        <div className="mb-6 flex flex-wrap gap-2">
          {RANGES.map((r) => (
            <Link
              key={r.key}
              href={`/admin/dashboard/gmv?range=${r.key}`}
              className={`inline-flex min-h-11 items-center rounded-xl px-4 py-2 text-sm font-semibold ${
                r.key === range ? "bg-indigo text-white" : "bg-indigo/10 text-indigo/70"
              }`}
            >
              {r.label}
            </Link>
          ))}
        </div>

        <Metrics rows={rows} range={range} mode="products"/>
        {slices.length === 0 ? (
          <p className="text-sm text-indigo/50">No delivered transactions in this period.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {slices.map((p) => {
              const share = total ? p.gmvMinor / total : 0;
              return (
                <Link
                  key={p.product}
                  href={`/admin/dashboard/gmv/${p.product}?range=${range}`}
                  className="rounded-2xl border border-indigo/10 bg-white p-4 hover:border-indigo/30"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <p className="font-semibold text-indigo">{txnTypeLabel(p.product)}</p>
                    <p className="font-heading font-bold text-indigo">{naira(p.gmvMinor)}</p>
                  </div>
                  <div className="mb-1 h-2 w-full overflow-hidden rounded-full bg-indigo/10">
                    <div className="h-full rounded-full bg-raviion-green" style={{ width: `${Math.max(share * 100, 2)}%` }} />
                  </div>
                  <p className="text-xs text-indigo/50">
                    {(share * 100).toFixed(1)}% of GMV · {p.txns.toLocaleString()} transactions →
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
