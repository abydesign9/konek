import {roleHasPermission} from "@/lib/admin/permissions";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { ProvidersConsole } from "./ProvidersConsole";

export default async function ProvidersPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  if(!await roleHasPermission(session.role,"vendors.manage"))redirect("/admin");
  return (
    <AdminShell adminEmail={session.email}>
      <ProvidersConsole />
    </AdminShell>
  );
}
