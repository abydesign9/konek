import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { ReferralsConsole } from "./ReferralsConsole";

export default async function ReferralsPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/referrals");
  return (
    <AdminShell adminEmail={session.email}>
      <ReferralsConsole />
    </AdminShell>
  );
}
