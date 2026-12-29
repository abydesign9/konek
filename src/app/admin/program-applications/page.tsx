import {roleHasPermission} from "@/lib/admin/permissions";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/session";
import { AdminShell } from "@/components/AdminShell";
import { ProgramApplicationsConsole } from "./ProgramApplicationsConsole";

export default async function ProgramApplicationsPage({searchParams}:{searchParams:Promise<{review?:string;program?:string}>}) {
  const {review,program}=await searchParams;
  const session = (await getAdminSession());
  if (!session) redirect("/admin/login");
  if(!await roleHasPermission(session.role,"programs.review"))redirect("/admin");
  return (
    <AdminShell adminEmail={session.email}>
      <ProgramApplicationsConsole review={typeof review==="string"?review:""} kind={typeof program==="string"?program:""} />
    </AdminShell>
  );
}
