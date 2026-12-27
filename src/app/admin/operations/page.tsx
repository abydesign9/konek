import Link from "next/link";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {simulationAllowed} from "@/lib/security/programmes";
import {AdminShell} from "@/components/AdminShell";
import {notFound,redirect} from "next/navigation";
import Console from "./Console";
export default async function Operations(){
 const admin=await getAdminSession();
 if(!admin)redirect("/admin/login");
 const areas:string[]=[];
 for(const [area,permission] of Object.entries({support:"support.reply",finance:"reconciliation.view",risk:"fraud.review",partners:"vendors.manage",controls:"release.pause"})){
  if(await roleHasPermission(admin.role,permission))areas.push(area);
 }
 if(!areas.length)notFound();
 if(!simulationAllowed())return <AdminShell adminEmail={admin.email}>
   <h1>Case management</h1>
   <section className="rv-panel">
    <h2>Case actions are paused</h2>
    <p className="mt-2 text-sm">The case workspace is available only in the test environment. You can still open the reports and queues allowed by your role.</p>
    <nav className="rv-links mt-4">
     {areas.includes("support")&&<Link href="/admin/support">Support tickets</Link>}
     {areas.includes("finance")&&<Link href="/admin/dashboard/transactions">Transaction history</Link>}
     <Link href="/admin">Admin home</Link>
    </nav>
   </section>
 </AdminShell>;
 return <AdminShell adminEmail={admin.email}><Console areas={areas}/></AdminShell>;
}
