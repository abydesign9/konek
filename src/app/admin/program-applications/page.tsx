import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { ProgramApplicationsConsole } from "./ProgramApplicationsConsole";

export default async function ProgramApplicationsPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  return (
    <AdminShell adminEmail={session.email}>
      <ProgramApplicationsConsole />
    </AdminShell>
  );
}
