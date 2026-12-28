import {requireAdminTool} from "@/lib/admin/toolAccess";
import {newOrdersAllowed} from "@/lib/security/programmes";
import { CasePanel } from "../../kyc/status/CasePanel";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { KycReviewConsole } from "./KycReviewConsole";

export default async function AdminKycPage() {
  const session = (await getAdminSession());

  if (!session) {
    redirect("/admin/login");
  }

  await requireAdminTool(session.role,"/admin/kyc");
  return (
    <AdminShell adminEmail={session.email}>
      {newOrdersAllowed()?<CasePanel staff/>:<p className="mb-4 text-sm text-text-secondary">The identity case workflow is paused. Existing review records are listed below.</p>}
      <KycReviewConsole />
    </AdminShell>
  );
}
