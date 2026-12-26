import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import {BalancePrivacy} from "@/components/BalancePrivacy";
import {PageHeader} from "@/components/PageHeader";
import { PrivacyPolicyContent } from "@/app/privacy/PrivacyPolicyContent";

// Signed-in equivalent of the public /privacy page — same content, rendered
// inside the app shell under the strict-CSP subtree instead of sending the
// user out to the public marketing site.
export default async function AppPrivacyPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect("/login");

  return (
    <main>
      <PageHeader title="Privacy controls" backHref="/settings"/>
      <div className="v7-stack">
        <BalancePrivacy/>
        <details className="rv-panel">
          <summary className="cursor-pointer font-semibold">Read privacy notice</summary>
          <p className="my-4 text-sm">Last updated July 2026</p>
          <PrivacyPolicyContent/>
        </details>
      </div>
    </main>
  );
}
