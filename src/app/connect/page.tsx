import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { PageHeader } from "@/components/PageHeader";
import { ServiceDirectory } from "@/components/ServiceDirectory";
import "../personal-refresh.css";

export default async function ConnectPage(){
  if(!await getSessionUserId()) redirect("/login");
  return <main className="personal-refresh">
    <PageHeader title="Services" backHref="/home"/>
    <ServiceDirectory/>
  </main>;
}
