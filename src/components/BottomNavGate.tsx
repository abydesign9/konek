"use client";

import { usePathname } from "next/navigation";
import { Demo } from "./Demo";
import { ConnectionNotice } from "./ConnectionNotice";
import { PersonalTheme } from "./PersonalTheme";
import { BottomNav } from "./BottomNav";

// Explicit customer routes only. Auth, public invoices, business, marketing
// and staff pages keep their own navigation at every viewport size.
const SHOW_PREFIXES = [
  "/home", "/setup", "/kyc", "/marketplace", "/education",
  "/wallet",
  "/connect",
  "/buy",
  "/esim",
  "/cards",
  "/agent",
  "/invite",
  "/notifications",
  "/support",
  "/rewards",
  "/profile",
  "/settings",
  "/squads",
  "/leaderboard",
  "/voice",
  "/transactions",
];

export function BottomNavGate({children}: {children: React.ReactNode}) {
  const pathname = usePathname();
  const route = SHOW_PREFIXES.find(p=>pathname===p || pathname.startsWith(p+"/"));
  if (!route) return <>{children}</>;
  return <PersonalTheme screen={pathname}>
    <BottomNav/>
    <div className="rv-content"><ConnectionNotice /><Demo path={pathname}/>{children}</div>
  </PersonalTheme>;
}
