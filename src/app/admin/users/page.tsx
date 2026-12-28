import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { UsersConsole } from "./UsersConsole";

export default async function UsersPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/users");
  return (
    <AdminShell adminEmail={session.email}>
      <UsersConsole />
    </AdminShell>
  );
}
