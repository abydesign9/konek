import {redirect} from "next/navigation";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import {AdminShell} from "@/components/AdminShell";
import {ExportForm,RangePicker,Metrics,Trend,Contributions,period,comparison} from "../Performance";

export const dynamic="force-dynamic";
export default async function Revenue({searchParams: searchParamsPromise}:{searchParams: Promise<{range?:string;group?:string}>}){
  const searchParams = await searchParamsPromise;
 const session=await getAdminSession();
 if(!session)redirect("/admin/login");
 if(!await roleHasPermission(session.role,"reconciliation.view"))redirect("/admin");
 const range=period(searchParams.range);
 await logAudit(session.adminUserId,"dashboard_view","dashboard","fees",{range});
 const {rows,previous}=await comparison(range);
 return <AdminShell adminEmail={session.email}><h1>Fee revenue</h1>
 <p className="mb-5 text-sm text-text-secondary">NGN spend only. Gross fees use the amounts recorded on delivered orders. Net revenue requires reconciled costs and adjustments.</p>
 <RangePicker url="/admin/dashboard/revenue" range={range}/><Metrics previous={previous} mode="fees" rows={rows} range={range}/><Trend rows={rows} fees range={range}/><Contributions byDay={searchParams.group==="day"} rows={rows} range={range}/><ExportForm range={range} view={searchParams.group==="day"?"daily":"fees"}/></AdminShell>
}
