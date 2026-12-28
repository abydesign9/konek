import {requireAdminTool} from "@/lib/admin/toolAccess";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { OnboardingConsole } from "./OnboardingConsole";

export default async function AdminOnboardingPage() {
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  await requireAdminTool(session.role,"/admin/onboarding");
  return (
    <AdminShell adminEmail={session.email}>
      <OnboardingConsole />
    </AdminShell>
  );
}
