import {redirect} from "next/navigation";
import {getSessionUserId} from "@/lib/auth/session";
import {PageHeader} from "@/components/PageHeader";
import {PaymentRecovery} from "@/components/PaymentRecovery";

export default async function RecoveryPage(){
  if(!await getSessionUserId()) redirect("/login");
  return <main className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-28 text-indigo">
    <PageHeader title="Find a payment" backHref="/wallet"/>
    <PaymentRecovery/>
  </main>;
}
