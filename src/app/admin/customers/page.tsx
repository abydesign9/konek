import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { CustomersConsole } from "./CustomersConsole";

export default async function CustomersPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/customers");
  return (
    <AdminShell adminEmail={session.email}>
      <CustomersConsole />
    </AdminShell>
  );
}
