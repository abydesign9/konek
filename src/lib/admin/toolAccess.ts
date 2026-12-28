import {redirect} from "next/navigation";
import {query} from "@/lib/db";
import {visibleAdminPage} from "./navigation";

// Recheck on direct requests, even if a cached menu still shows the link.
export async function requireAdminTool(role:string,path:string){
 const rows=await query<{permission_key:string}>("SELECT permission_key FROM admin_role_permissions WHERE role_name=$1",[role]);
 if(!visibleAdminPage(path,{role,grants:rows.rows.map(x=>x.permission_key),registration:false}))redirect("/admin");
}
