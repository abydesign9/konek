"use client";
import {Suspense} from "react";
import {PaymentRoute} from "./CustomerPayments";

import { usePathname } from "next/navigation";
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

export function BottomNavGate({children,sample}: {sample:boolean;children: React.ReactNode}) {
  const pathname = usePathname();
  const route = SHOW_PREFIXES.find(p=>pathname===p || pathname.startsWith(p+"/"));
  if (!route) return <>{children}</>;
  return <PersonalTheme screen={pathname}>
    <BottomNav/>
    <div className="rv-content"><ConnectionNotice /><Suspense fallback={<p role="status">Loading…</p>}><PaymentRoute sample={sample}>{children}</PaymentRoute></Suspense></div>
  </PersonalTheme>;
}
