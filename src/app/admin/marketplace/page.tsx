import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { MarketplaceConsole } from "./MarketplaceConsole";

export default async function MarketplacePage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/marketplace");
  return (
    <AdminShell adminEmail={session.email}>
      <MarketplaceConsole />
    </AdminShell>
  );
}
