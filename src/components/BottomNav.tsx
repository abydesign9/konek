"use client";

import {V7Icon} from "./V7Icon";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconHome, IconWallet, IconMore, IconCard, IconProfile, IconBell, IconHistory, IconHelp, IconSliders, IconBusiness } from "./icons";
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
    match: (p) => p.startsWith("/profile") || p.startsWith("/settings") || /^\/(kyc|invite|support|rewards|squads|leaderboard)(\/|$)/.test(p),
  },
];

const tools = [
  {label:"Transactions",href:"/transactions",icon:IconHistory},
  {label:"Notifications",href:"/notifications",icon:IconBell},
  {label:"Settings",href:"/settings",icon:IconSliders},
  {label:"Support",href:"/support",icon:IconHelp},
];
export function BottomNav() {
  const pathname=usePathname();
  const current=TABS.find(t=>t.match(pathname))?.href;
  const desktop=tools.find(t=>pathname===t.href||pathname.startsWith(t.href+"/"))?.href??current;
  return <>
    <nav className="rv-dock" aria-label="Main navigation">
      {TABS.map(({label,href},i)=><Link key={href} href={href} aria-current={current===href?"page":undefined}>
        <V7Icon name={(["house","layout-grid","wallet","credit-card","user"] as const)[i]}/>{label}</Link>)}
    </nav>
    <aside className="rv-side">
      <Link href="/home" className="rv-wordmark" aria-label="Raviion home">
        <Image alt="" src="/brand/raviion-v7.svg" width={34} height={34}/><span>raviion</span>
      </Link>
      <nav aria-label="Personal navigation">
        {[TABS,tools].map((items,index)=><div key={index}>
          <p>{index?"Manage":"Personal"}</p>
          {items.map(({label,href,icon:Icon})=><Link key={href} aria-label={label} title={label} href={href} aria-current={desktop===href?"page":undefined}>
            <Icon aria-hidden className="h-5 w-5"/><span>{label}</span>
          </Link>)}
        </div>)}
      </nav>
      <Link href="/business" className="rv-switch" title="Business" aria-label="Business">
        <IconBusiness aria-hidden className="h-5 w-5"/><span>Business ↗</span>
      </Link>
    </aside>
  </>;
}
