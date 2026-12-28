import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { PromotionsConsole } from "./PromotionsConsole";

export default async function PromotionsPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/promotions");
  return (
    <AdminShell adminEmail={session.email}>
      <PromotionsConsole />
    </AdminShell>
  );
}
