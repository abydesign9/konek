import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { businessMetrics } from "@/lib/admin/metrics";
import { DashboardTabs, Section, StatCard, TableCard, naira } from "../ui";

export const dynamic = "force-dynamic";

// Business (B2B) dashboard — onboarding pipeline and bulk volume.
export default async function BusinessDashboardPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  if(!await roleHasPermission(session.role,"business.approve"))redirect("/admin");
  await logAudit(session.adminUserId,"dashboard_view","dashboard","business",{reason:"Staff report"});

  const m = await businessMetrics();
  const verified = m.byStatus["verified"] ?? 0;
  const pending = m.byStatus["pending"] ?? 0;
  const rejected = m.byStatus["rejected"] ?? 0;

  return (
    <AdminShell adminEmail={session.email}>
      <p className="mb-4 break-words rounded-xl border border-border-soft bg-white px-4 py-3 text-xs leading-5 text-text-secondary">As of {new Date().toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})} UTC · Internal records only. External settlement and cost feeds unavailable.</p>
      <div className="min-w-0">
        <h1 className="mb-1 font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Businesses</h1>
        <p className="mb-5 text-sm text-text-secondary">
          Onboarding pipeline and bulk distribution volume. Businesses stay locked until KYB approval.
        </p>
        <DashboardTabs active="business" />

        <Section title="Pipeline">
          <StatCard label="Verified businesses" value={verified.toLocaleString()} tone="good" />
          <StatCard label="Awaiting approval" value={pending.toLocaleString()} tone={pending > 0 ? "warn" : "default"} href="/admin#business-review" sub={pending > 0 ? "approve in the console →" : undefined} />
          <StatCard label="Rejected" value={rejected.toLocaleString()} />
          <StatCard label="New this month" value={m.newMtd.toLocaleString()} />
        </Section>

        <Section title="NGN batches created this month">
          <StatCard label="Delivered volume" sub="Matched to delivered transactions" value={naira(m.bulkVolumeMtdMinor)} tone="good" />
          <StatCard label="Bulk batches" value={m.bulkBatchesMtd.toLocaleString()} />
          <StatCard label="Employee records" value={m.employeesServed.toLocaleString()} sub="across all businesses" />
        </Section>

        <Section title="Distribution exceptions · items">
          <StatCard label="Pending" value={m.pendingItems.toLocaleString()}/>
          <StatCard label="Failed" value={m.failedItems.toLocaleString()}/>
          <StatCard label="Unmatched deliveries" value={m.unmatchedItems.toLocaleString()} sub="Excluded from volume"/>
        </Section>
        <Section title="Top businesses (MTD)">
          <TableCard
            title="By matched NGN deliveries"
            rows={m.topBusinesses.map((b, i) => ({
              label: `${i + 1}. ${b.legalName}`,
              value: naira(b.volumeMinor),
            }))}
          />
        </Section>
      </div>
    </AdminShell>
  );
}
