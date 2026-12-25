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

  return (
    <AdminShell adminEmail={session.email}>
      <CasePanel staff/>
      <KycReviewConsole />
    </AdminShell>
  );
}
