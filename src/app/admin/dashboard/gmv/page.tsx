import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import {breakdown,total} from "@/lib/admin/performance";
import { txnTypeLabel } from "@/lib/format";
import {cash,Metrics,comparison,RangePicker,period,ExportForm} from "../Performance";

export const dynamic = "force-dynamic";

export default async function GmvByProductPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ range?: string;sort?:string }> }) {
  const searchParams = await searchParamsPromise;
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  if(!await roleHasPermission(session.role,"reconciliation.view"))redirect("/admin");
  await logAudit(session.adminUserId,"dashboard_view","dashboard","gmv",{reason:"Staff report"});

  const range=period(searchParams.range);
  const {rows,previous}=await comparison(range);
  const aggregate=total(rows);
  const sort=searchParams.sort==="orders"||searchParams.sort==="failed"?searchParams.sort:"sales";
  const ranking=breakdown(rows,"product",sort);
  return <AdminShell adminEmail={session.email}>
    <h1 className="mb-2">Product sales</h1>
    <p className="mb-5 text-sm text-text-secondary">Delivered NGN spend · Choose a product for the provider breakdown.</p>
    <RangePicker range={range} url="/admin/dashboard/gmv"/>
    <Metrics previous={previous} rows={rows} range={range} mode="products"/>
    <section className="rv-panel">
      <h2>Product ranking</h2>
      <nav className="rv-links mb-3" aria-label="Rank by">
        {Object.entries({sales:"Sales value",orders:"Order count",failed:"Failures"}).map(([id,label])=>
          <Link key={id} href={"/admin/dashboard/gmv?range="+range+"&sort="+id} aria-current={sort===id?"page":undefined}>{label}</Link>)}
      </nav>
      {!ranking.length&&<p>No orders in this period.</p>}
      {ranking.map((p,i)=>{
        const share=aggregate.sales?p.sales/aggregate.sales*100:0;
        return <div key={p.name} className="border-t border-border-soft py-4 text-sm">
          <Link href={"/admin/dashboard/gmv/"+p.name+"?range="+range} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <strong>{i+1}. {txnTypeLabel(p.name)}</strong>
            <strong>{cash(p.sales)}</strong>
            <span>{p.orders} attempts</span>
            <span>{(100*p.ok/p.orders).toFixed(1)}% delivered →</span>
          </Link>
          <div className="my-2 h-2 rounded-full bg-indigo/5"><div className="h-full rounded-full bg-raviion-green" style={{width:share+"%"}}/></div>
          <div className="flex flex-wrap justify-between gap-2 text-xs">
            <span>{share.toFixed(1)}% of sales · {p.ok} delivered</span>
            <Link className="font-semibold text-raviion-green" href={"/admin/dashboard/transactions?status=failed&range="+range+"&product="+p.name}>{p.failed} failed →</Link>
          </div>
        </div>
      })}
    </section>
    <ExportForm range={range} view="sales"/>
  </AdminShell>;
}
