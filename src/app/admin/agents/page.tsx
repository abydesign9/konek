import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { AgentsConsole } from "./AgentsConsole";

export const dynamic = "force-dynamic";

export default async function AdminAgentsPage({searchParams}:{searchParams:Promise<{review?:string;program?:string}>}) {
  const {review}=await searchParams;
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/agents");
  return (
    <AdminShell adminEmail={session.email}>
      <AgentsConsole review={typeof review==="string"?review:""} />
    </AdminShell>
  );
}
