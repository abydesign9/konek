"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconHome, IconWallet, IconMore, IconCard, IconProfile } from "./icons";
import type { ComponentType, SVGProps } from "react";

interface Tab {
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  match: (p: string) => boolean;
}

const TABS: Tab[] = [
  { label: "Home", href: "/home", icon: IconHome, match: (p) => p === "/home" },
  {
    label: "Services",
    href: "/connect",
    icon: IconMore,
    match: (p) =>
      p.startsWith("/connect") ||
      p.startsWith("/buy") ||
      p.startsWith("/esim") || p.startsWith("/education") || p.startsWith("/voice") ||
      p === "/marketplace" ||
      p === "/agent",
  },
  {
    label: "Wallets",
    href: "/wallet",
    icon: IconWallet,
    match: (p) => p.startsWith("/wallet") || p === "/transactions" || p === "/pay-invoice",
  },
  {
    label: "My cards",
    href: "/cards",
    icon: IconCard,
    match: (p) => p.startsWith("/cards"),
  },
  {
    label: "Profile",
    href: "/profile",
    icon: IconProfile,
    match: (p) => p.startsWith("/profile") || p.startsWith("/settings") || /^\/(business|kyc|invite|support|rewards|squads|leaderboard)(\/|$)/.test(p),
  },
];

export function BottomNav() {
 const pathname=usePathname();
 const current=TABS.find(t=>t.match(pathname));
 return <nav className="rv-dock" aria-label="Main navigation">
 {TABS.map(({label,href,icon:Icon})=><Link key={href} href={href} aria-current={current?.href===href?"page":undefined}>
 <Icon aria-hidden className="h-5 w-5"/>{label}</Link>)}
 </nav>
}
