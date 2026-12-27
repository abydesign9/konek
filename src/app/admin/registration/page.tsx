import {notFound,redirect} from "next/navigation";
import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {AdminShell} from "@/components/AdminShell";
import Centre from "@/app/business/registration/Centre";
import "@/app/business/books/books.css";
import "@/app/business/registration/centre.css";

export default async function Page(){
 const admin=await getAdminSession();
 if(!admin)redirect("/admin/login");
 if(process.env.BUSINESS_BOOKS!=="true"||process.env.ASSISTED_REGISTRATION!=="true")notFound();
 const grants=await Promise.all(["manage","verify","process","finance","audit","support"].map(k=>roleHasPermission(admin.role,"cac."+k)));
 if(!grants.some(Boolean))notFound();
 return <AdminShell adminEmail={admin.email}><Centre staff/></AdminShell>;
}
