import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { FinancialConfigConsole } from "./FinancialConfigConsole";

export default async function FinancialConfigPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/financial-config");
  return (
    <AdminShell adminEmail={session.email}>
      <FinancialConfigConsole />
    </AdminShell>
  );
}
