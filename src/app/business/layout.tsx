import {BooksFlag} from "@/components/BooksFlag";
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
  if(!await getSessionUserId())redirect("/login?next=/business");
  return <BooksFlag enabled={process.env.BUSINESS_BOOKS==="true"}><WorkspaceSwitcher>{children}</WorkspaceSwitcher></BooksFlag>;
}
