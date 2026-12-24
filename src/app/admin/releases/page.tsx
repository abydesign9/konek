import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { roleHasPermission } from "@/lib/admin/permissions";
import { logAudit } from "@/lib/audit";
import { AdminShell } from "@/components/AdminShell";
import { marketplaceMode } from "@/lib/security/capabilities";
import ReleaseCard from "./ReleaseCard";

export default async function Releases() {
  const admin=await getAdminSession();
  if (!admin) redirect("/admin/login");
  if (!await roleHasPermission(admin.role,"release.pause")) redirect("/admin/dashboard");
  const cards=await Promise.all(["esim_marketplace","business_distributions","education","education_referrals","invoices","payroll","invoice_api","education_agents"].map(async service=>{
    const control=await marketplaceMode(service);
    await logAudit(admin.adminUserId,"release_view","service",service,{version:control.version});
    return <ReleaseCard key={service} service={service} mode={control.mode} version={control.version}/>;
  }));
  return <AdminShell adminEmail={admin.email}>{cards}</AdminShell>;
}
