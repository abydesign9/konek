import {roleHasPermission} from "@/lib/admin/permissions";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { SupportConsole } from "./SupportConsole";

export default async function AdminSupportPage({searchParams}:{searchParams:Promise<{status?:string;priority?:string}>}) {
  const {status,priority}=await searchParams;
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  if(!await roleHasPermission(session.role,"support.reply"))redirect("/admin");
  return (
    <AdminShell adminEmail={session.email}>
      <SupportConsole key={JSON.stringify([status,priority])} initial={status} filter={priority} />
    </AdminShell>
  );
}
