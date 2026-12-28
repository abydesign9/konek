import {newOrdersAllowed} from "@/lib/security/programmes";
import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { NotificationsConsole } from "./NotificationsConsole";

export default async function AdminNotificationsPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/notifications");
  return (
    <AdminShell adminEmail={session.email}>
      <NotificationsConsole rehearsalEnabled={newOrdersAllowed()} />
    </AdminShell>
  );
}
