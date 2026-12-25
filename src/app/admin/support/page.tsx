import {roleHasPermission} from "@/lib/admin/permissions";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { SupportConsole } from "./SupportConsole";

export default async function AdminSupportPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  if(!await roleHasPermission(session.role,"support.reply"))redirect("/admin");
  return (
    <AdminShell adminEmail={session.email}>
      <SupportConsole />
    </AdminShell>
  );
}
