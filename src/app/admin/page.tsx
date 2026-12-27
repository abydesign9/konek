import {roleHasPermission} from "@/lib/admin/permissions";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { AdminConsole } from "./AdminConsole";

export default async function AdminPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  return (
    <AdminShell adminEmail={session.email}>
      <AdminConsole books={process.env.BUSINESS_BOOKS==="true"&&await roleHasPermission(session.role,"books.manage")} />
    </AdminShell>
  );
}
