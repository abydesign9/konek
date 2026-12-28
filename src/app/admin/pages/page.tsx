import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { PagesConsole } from "./PagesConsole";

export default async function AdminPagesPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/pages");
  return (
    <AdminShell adminEmail={session.email}>
      <PagesConsole />
    </AdminShell>
  );
}
