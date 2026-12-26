import {RangePicker,Metrics,Trend,period,report} from "./Performance";
import Link from "next/link";
import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { executiveMetrics } from "@/lib/admin/metrics";
import { txnTypeLabel } from "@/lib/format";
import { DashboardTabs, Section, StatCard, TableCard, naira, pct } from "./ui";

export const dynamic = "force-dynamic";

// Executive dashboard — the first page after admin login. Answers "how is
// Raviion performing today?" at a glance; every card drills down.
export default async function ExecutiveDashboardPage({searchParams}:{searchParams:{range?:string}}) {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  if(!await roleHasPermission(session.role,"reconciliation.view"))redirect("/admin");
  await logAudit(session.adminUserId,"dashboard_view","dashboard","dashboard",{reason:"Staff report"});

  const range=period(searchParams.range);
  const [m,rows]=await Promise.all([executiveMetrics(),report(range)]);
  return (
    <AdminShell adminEmail={session.email}>
      <p className="mb-4 break-words rounded-xl border border-border-soft bg-white px-4 py-3 text-xs leading-5 text-text-secondary">As of {new Date().toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})} UTC · Internal records only. External settlement and cost feeds unavailable.</p>
      <div className="min-w-0">
        <h1 className="mb-4">Sales overview</h1>
        <DashboardTabs active="executive" />
        <RangePicker url="/admin/dashboard" range={range}/>
        <Metrics mode="overview" rows={rows} range={range}/>
        <Trend rows={rows} range={range}/>
        <div className="rv-links mb-6"><Link href={"/admin/dashboard/transactions?range="+range}>Latest transactions →</Link><Link href={"/admin/dashboard/gmv?range="+range}>Product ranking →</Link></div>
        <Section title="Financial activity">
          <TableCard
            title="Transaction value by product this month"
            href="/admin/dashboard/gmv?range=mtd"
            rows={m.revenueByProduct.slice(0, 6).map((p) => ({
              label: txnTypeLabel(p.product),
              value: naira(p.gmvMinor),
              sub: `${p.txns.toLocaleString()} transactions`,
              href: `/admin/dashboard/gmv/${p.product}?range=mtd`,
            }))}
          />
        </Section>

        <Section title="Customers">
          <StatCard label="New signups today" value={m.customers.signupsToday.toLocaleString()} href="/admin/dashboard/growth" />
          <StatCard label="Active users today" value={m.customers.activeToday.toLocaleString()} href="/admin/dashboard/growth" />
          <StatCard label="Active users (30d)" value={m.customers.active30d.toLocaleString()} href="/admin/dashboard/growth" />
          <StatCard label="Returning users (30d)" value={m.customers.returning30d.toLocaleString()} href="/admin/dashboard/growth" />
          <StatCard label="New businesses (MTD)" value={m.customers.newBusinessesMtd.toLocaleString()} href="/admin/dashboard/business" />
          <StatCard label="New agents (MTD)" value={m.customers.newAgentsMtd.toLocaleString()} href="/admin/dashboard/agents" />
          <StatCard label="KYC completion" value={pct(m.customers.kycCompletionRate)} href="/admin/kyc" />
          <StatCard label="Referral conversion" value={pct(m.customers.referralConversionRate)} href="/admin/dashboard/growth" />
        </Section>

        <Section title="Transactions (today)">
          <StatCard label="Total" value={m.txns.todayTotal.toLocaleString()} href="/admin/dashboard/gmv?range=today" />
          <StatCard label="Successful" value={m.txns.todayDelivered.toLocaleString()} tone="good" />
          <StatCard
            label="Failed"
            value={m.txns.todayFailed.toLocaleString()}
            tone={m.txns.todayFailed > 0 ? "bad" : "default"}
            href="/admin/dashboard/ops"
          />
          <StatCard
            label="Pending"
            value={m.txns.todayPending.toLocaleString()}
            tone={m.txns.todayPending > 0 ? "warn" : "default"}
            href="/admin/dashboard/ops"
          />
          <StatCard label="Average value" value={naira(m.txns.avgValueTodayMinor)} />
        </Section>

        <Section title="Providers (last hour)">
          {m.providers.length === 0 ? (
            <StatCard label="Provider calls" value="—" sub="No provider traffic in the last hour" href="/admin/providers" />
          ) : (
            m.providers.map((p) => {
              const rate = p.successRatePct ?? 0;
              return (
                <StatCard
                  key={p.provider}
                  label={p.provider}
                  value={p.successRatePct === null ? "—" : `${rate.toFixed(0)}%`}
                  sub={`${p.calls} calls · p95 ${p.latencyP95Ms ?? "—"}ms${p.circuitOpen > 0 ? " · ⚡ circuit open" : ""}`}
                  tone={p.successRatePct === null ? "default" : rate >= 98 ? "good" : rate >= 90 ? "warn" : "bad"}
                  href="/admin/providers"
                />
              );
            })
          )}
        </Section>

        <Section title="Operations">
          <StatCard label="Open tickets" value={m.ops.supportOpen.toLocaleString()} href="/admin/dashboard/support" tone={m.ops.supportOpen > 0 ? "warn" : "default"} />
          <StatCard label="Fraud reviews" value={m.ops.fraudOpen.toLocaleString()} href="/admin/dashboard/ops" tone={m.ops.fraudOpen > 0 ? "bad" : "default"} />
          <StatCard label="Pending KYC" value={m.ops.kycPending.toLocaleString()} href="/admin/kyc" />
          <StatCard label="Pending businesses" value={m.ops.businessPending.toLocaleString()} href="/admin/dashboard/business" />
          <StatCard label="Stuck transactions" value={m.ops.pendingTxns.toLocaleString()} href="/admin/dashboard/ops" tone={m.ops.pendingTxns > 0 ? "warn" : "default"} />
        </Section>
      </div>
    </AdminShell>
  );
}
