import {query} from "@/lib/db";
import {newOrdersAllowed} from "@/lib/security/programmes";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { AdminConsole } from "./AdminConsole";

export default async function AdminPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  const {rows}=await query<{permission_key:string}>("SELECT permission_key FROM admin_role_permissions WHERE role_name=$1",[session.role]);
  const grants=rows.map(row=>row.permission_key);
  return (
    <AdminShell adminEmail={session.email}>
      <AdminConsole books={process.env.BUSINESS_BOOKS==="true"&&grants.includes("books.manage")} grants={grants} adminId={session.adminUserId} superAdmin={session.role==="super_admin"} payments={newOrdersAllowed()} />
    </AdminShell>
  );
}
