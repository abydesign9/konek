import "../portal.css";
import {BooksFlag} from "@/components/BooksFlag";
import {headers} from "next/headers";
import {businessLogin} from "@/lib/business/workspaceClient";
import {redirect} from "next/navigation";
import {getSessionUserId} from "@/lib/auth/session";
import WorkspaceSwitcher from "@/components/WorkspaceSwitcher";
import type { ReactNode } from "react";

// Authenticated / interactive app subtree: force dynamic rendering so middleware
// can stamp a per-request nonce for the strict CSP (see src/middleware.ts). These
// routes are never statically cached. (Route Segment Config only takes effect in
// a server component like this layout — not in a "use client" page.)
export const metadata={title:{absolute:"Ravion Business"}};
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: ReactNode }) {
  if(!await getSessionUserId())redirect(businessLogin(headers().get("x-konek-path")));
  return <BooksFlag assisted={process.env.ASSISTED_REGISTRATION==="true"} enabled={process.env.BUSINESS_BOOKS==="true"}><WorkspaceSwitcher>{children}</WorkspaceSwitcher></BooksFlag>;
}
