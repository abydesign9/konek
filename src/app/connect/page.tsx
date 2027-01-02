import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";

import { ServiceDirectory } from "@/components/ServiceDirectory";
import "../personal-refresh.css";

export default async function ConnectPage(){
  const account=await getSessionUserId();
  if(!account) redirect("/login");
  return <main className="personal-refresh">
    <ServiceDirectory account={account}/>
  </main>;
}
