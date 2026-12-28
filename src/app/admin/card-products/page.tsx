import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { CardProductsConsole } from "./CardProductsConsole";

export default async function CardProductsPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/card-products");
  return (
    <AdminShell adminEmail={session.email}>
      <CardProductsConsole />
    </AdminShell>
  );
}
