import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {simulationAllowed} from "@/lib/security/programmes";
import {AdminShell} from "@/components/AdminShell";
import {notFound,redirect} from "next/navigation";
import Console from "./Console";
export default async function Operations(){
 const admin=await getAdminSession();
 if(!admin)redirect("/admin/login");
 if(!simulationAllowed())notFound();
 const areas:string[]=[];
 for(const [area,permission] of Object.entries({support:"support.reply",finance:"reconciliation.view",risk:"fraud.review",partners:"vendors.manage",controls:"release.pause"})){
  if(await roleHasPermission(admin.role,permission))areas.push(area);
 }
 if(!areas.length)notFound();
 return <AdminShell adminEmail={admin.email}><Console areas={areas}/></AdminShell>;
}
