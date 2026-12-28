import {redirect} from "next/navigation";
import {AdminShell} from "@/components/AdminShell";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {simulationAllowed} from "@/lib/security/programmes";
import {listIssueExceptions} from "@/lib/cards/issueExceptions";
import {IssueReview,type RequestRow} from "./IssueReview";

export default async function Page(){
 const session=await getAdminSession();
 if(!session)redirect("/admin/login");
 if(!await roleHasPermission(session.role,"business.approve"))redirect("/admin");
 return <AdminShell adminEmail={session.email}>
   <h1 className="text-2xl font-bold">Additional expense cards</h1>
   {simulationAllowed()?<IssueReview initial={await listIssueExceptions() as RequestRow[]}/>:<p>Test card review is unavailable.</p>}
 </AdminShell>;
}
