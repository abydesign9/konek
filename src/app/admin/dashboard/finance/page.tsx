import {simulationAllowed} from "@/lib/security/programmes";
import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import {educationCases} from "@/lib/education/evidence";
import {cardCases} from "@/lib/cards/finance";
import {SupplierQueue} from "@/components/PaymentRecovery";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { financeMetrics } from "@/lib/admin/metrics";
import { DashboardTabs, Section, StatCard, TableCard } from "../ui";

function amount(minor:string,currency:string){
 const n=BigInt(minor),absolute=n<0n?-n:n;
 return currency+" "+(n<0n?"−":"")+(absolute/100n).toLocaleString("en-NG")+"."+(absolute%100n).toString().padStart(2,"0");
}
const owner=(type:string)=>type==="user"?"Personal":type==="business"?"Business":type;
export const dynamic = "force-dynamic";

// Finance dashboard — balances, obligations and money movement this month.
export default async function FinanceDashboardPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");

  if(!await roleHasPermission(session.role,"reconciliation.view"))redirect("/admin");
  await logAudit(session.adminUserId,"finance_view","dashboard","finance",{reason:"Finance dashboard"});
  const [m,education,cases]=await Promise.all([
    financeMetrics(),educationCases(session.adminUserId),cardCases(session.adminUserId)
  ]);

  return (
    <AdminShell adminEmail={session.email}>
      <p className="mb-4 break-words rounded-xl border border-border-soft bg-white px-4 py-3 text-xs leading-5 text-text-secondary">As of {new Date().toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})} UTC · Internal records only. External settlement and cost feeds unavailable.</p>
      <div className="min-w-0">
        <h1 className="mb-1 font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Finance review</h1>
        <p className="mb-5 text-sm text-text-secondary">
          Wallet liabilities, reservations and month-to-date money movement. Balances are derived from
          the double-entry ledger.
        </p>
        <DashboardTabs active="finance" />

        <Section title="Wallet liabilities · posted ledger">
          {!m.wallets.length&&<StatCard label="Wallets" value="—" sub="No accounts yet"/>}
          {m.wallets.map(w=><StatCard key={w.owner+w.currency} label={owner(w.owner)+" · "+w.currency}
            value={amount(w.total,w.currency)} tone={Number(w.discrepancies)?"warn":"default"}
            sub={w.wallets+" accounts · "+(Number(w.discrepancies)?w.discrepancies+" balance mismatches · absolute difference "+amount(w.variance,w.currency):"Cached balances match")}/>)}
        </Section>
        <Section title="Funds on hold">
          {!m.held.length&&<StatCard label="Held reservations" value="None"/>}
          {m.held.map(h=><StatCard key={h.owner+h.currency} label={owner(h.owner)+" · "+h.count+" held"}
            value={amount(h.total,h.currency)} sub={"Oldest hold · "+h.oldest.toISOString().slice(0,16).replace("T"," ")+" UTC"} tone="warn"/>)}
        </Section>
        <Section title="Money movement by status · month to date">
          {!m.activity.length&&<StatCard label="Activity" value="No records"/>}
          {m.activity.map(a=><StatCard key={[a.type,a.currency,a.status].join("-")} label={a.type.replaceAll("_"," ")+" · "+a.currency}
            value={amount(a.total,a.currency)} sub={a.count+" · "+a.status.replaceAll("_"," ")} tone={a.status==="failed"?"warn":"default"}/>)}
        </Section>

        {simulationAllowed()?<SupplierQueue/>:<p className="text-sm text-text-secondary">Supplier recovery cases are available only in the test environment.</p>}
        {education.length>0 && <section className="my-5 rounded-xl bg-white p-5">
          <h2 className="font-heading font-bold">Education · Awaiting confirmation</h2>
          <p>Oldest 50 requests. Check provider delivery and school allocation independently.</p>
          {education.map(e=><p key={e.request_id} className="break-all py-2 text-sm">{e.request_id} · {e.state} {e.refund_id && " · Check return "+e.refund_id}</p>)}
        </section>}
        {cases && <section className="my-6 rounded-xl border border-indigo/10 bg-white p-5">
          <h2 className="font-heading text-lg font-bold">Card cases · simulation</h2>
          <p className="mb-3 text-sm text-indigo/60">{cases[0]?.total ?? 0} open · Oldest 50 shown. Match the original reference before taking action.</p>
          {cases.map(item => <div key={item.id} className="border-t py-3 text-sm">
            <strong>{item.kind} · {item.state}</strong> · {item.currency} {(Number(item.amount)/100).toFixed(2)}
            <p className="break-all text-xs">{item.id} · {new Date(item.created_at).toISOString()}</p>
          </div>)}
        </section>}
        <Section title="Tools">
          <TableCard
            title="Finance tools"
            rows={[
              { label: "Transactions ledger", value: "→", sub: "Search orders and trace settlements", href: "/admin/dashboard/transactions" },
              { label: "FX rates", value: "→", sub: "Mid rate and spread configuration", href: "/admin/rates" },
              { label: "Catalog pricing", value: "→", sub: "Plan prices and margins", href: "/admin/rates" },
            ]}
          />
        </Section>
      </div>
    </AdminShell>
  );
}
