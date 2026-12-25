import { CasePanel } from "./CasePanel";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { getSessionUserId } from "@/lib/auth/session";
import { getKycStatus } from "@/lib/kyc/kycService";
import { IdentityCard } from "./IdentityCard";

export default async function KycStatusPage() {
  const id = await getSessionUserId();
  if (!id) redirect("/login");
  const status = await getKycStatus(id);
  return <main className="min-h-screen bg-background pb-28">
    <PageHeader title="Verification status" backHref="/home"/>
    <div className="mx-auto max-w-lg px-4 py-4 sm:px-6">
      <IdentityCard data={{...status,validUntil:status.validUntil ? new Date(status.validUntil).toISOString() : null}}/>
      <CasePanel declined={status.status==="rejected"}/>
    </div>
  </main>;
}
