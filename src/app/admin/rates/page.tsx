import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { RatesConsole } from "./RatesConsole";

export default async function RatesPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/rates");
  return (
    <AdminShell adminEmail={session.email}>
      <RatesConsole />
    </AdminShell>
  );
}
