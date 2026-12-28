import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { KycConfigConsole } from "./KycConfigConsole";

export default async function KycConfigPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/kyc-config");
  return (
    <AdminShell adminEmail={session.email}>
      <KycConfigConsole />
    </AdminShell>
  );
}
