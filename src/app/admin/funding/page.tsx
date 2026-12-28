import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { FundingConsole } from "./FundingConsole";

export default async function FundingPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/funding");
  return (
    <AdminShell adminEmail={session.email}>
      <FundingConsole />
    </AdminShell>
  );
}
