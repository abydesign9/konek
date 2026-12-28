import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { AgentProgramConsole } from "./AgentProgramConsole";

export default async function AgentProgramPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/agent-program");
  return (
    <AdminShell adminEmail={session.email}>
      <AgentProgramConsole />
    </AdminShell>
  );
}
