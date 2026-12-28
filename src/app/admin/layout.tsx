import "../portal.css";
import {getAdminSession} from "@/lib/admin/session";
import {query} from "@/lib/db";
import {AdminAccess} from "@/components/AdminAccess";
import type { ReactNode } from "react";

// Authenticated / interactive app subtree: force dynamic rendering so middleware
// can stamp a per-request nonce for the strict CSP (see src/middleware.ts). These
// routes are never statically cached. (Route Segment Config only takes effect in
// a server component like this layout — not in a "use client" page.)
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: ReactNode }) {
  const session=await getAdminSession();
  if(!session)return children;
  const access=await query<{permission_key:string}>("SELECT permission_key FROM admin_role_permissions WHERE role_name=$1",[session.role]);
  return <AdminAccess value={{role:session.role,grants:access.rows.map(x=>x.permission_key),
    registration:process.env.BUSINESS_BOOKS==="true"&&process.env.ASSISTED_REGISTRATION==="true"}}>{children}</AdminAccess>;
}
