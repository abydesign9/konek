"use client";

import {PortalDrawer} from "./PortalDrawer";
import {useAdminAccess,visibleAdminPage} from "./AdminAccess";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BellIcon,
  ChevronDownIcon,
  CompassIcon,
  DashboardIcon,
  LogoutIcon,
  MenuIcon,
  ProvidersIcon,
  RatesIcon,
  ReferralsIcon,
  SearchIcon,
  SettingsIcon,
  SupportIcon,
  UsersIcon,
} from "./adminIcons";

// Desktop-first ops dashboard shell (Stripe/Linear/Vercel-style) — deliberately
// separate from the customer app's mobile-first PageHeader/bottom-nav
// language. Fixed sidebar + sticky topnav on desktop; collapses to a drawer
// on mobile. Nav points at the real, fully-built pages (not stubs).
const NAV_GROUPS = [
  {
    label: "Performance",
    items: [
      { label: "Sales overview", href: "/admin/dashboard", icon: DashboardIcon },
      { label: "Transactions", href: "/admin/dashboard/transactions", icon: RatesIcon },
      { label: "Fee revenue", href: "/admin/dashboard/revenue", icon: RatesIcon },
      { label: "Product sales", href: "/admin/dashboard/gmv", icon: DashboardIcon },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Operations centre", href: "/admin", icon: DashboardIcon },
      { label: "Finance review", href: "/admin/dashboard/finance", icon: RatesIcon },
      { label: "Approvals", href: "/admin/approvals", icon: UsersIcon },
      { label: "Customers", href: "/admin/customers", icon: UsersIcon },
      { label: "CAC registration", href: "/admin/registration", icon: UsersIcon },
      { label: "Identity checks", href: "/admin/kyc", icon: UsersIcon },
      { label: "Agent network", href: "/admin/agents", icon: UsersIcon },
      { label: "Agent programme", href: "/admin/agent-program", icon: ReferralsIcon },
      { label: "Businesses", href: "/admin/dashboard/business", icon: UsersIcon },
      { label: "Risk", href: "/admin/dashboard/ops", icon: DashboardIcon },
      { label: "Case management", href: "/admin/operations", icon: SupportIcon },
      { label: "Support", href: "/admin/support", icon: SupportIcon },
    ],
  },
  {
    label: "Reports",
    items: [
      { label: "Growth", href: "/admin/dashboard/growth", icon: DashboardIcon },
      { label: "Agent performance", href: "/admin/dashboard/agents", icon: UsersIcon },
      { label: "Support performance", href: "/admin/dashboard/support", icon: SupportIcon },
    ],
  },
  {
    label: "Management",
    items: [
      { label: "Access & roles", href: "/admin/users", icon: UsersIcon },
      { label: "Audit trail", href: "/admin/audit", icon: SettingsIcon },
      { label: "Rates", href: "/admin/rates", icon: RatesIcon },
      { label: "Funding", href: "/admin/funding", icon: RatesIcon },
      { label: "KYC config", href: "/admin/kyc-config", icon: SettingsIcon },
      { label: "Referrals", href: "/admin/referrals", icon: ReferralsIcon },
      { label: "Providers", href: "/admin/providers", icon: ProvidersIcon },
      { label: "Marketplace", href: "/admin/marketplace", icon: ProvidersIcon },
    ],
  },
  {
    label: "Marketing",
    items: [
      { label: "Notifications", href: "/admin/notifications", icon: BellIcon },
      { label: "Promotions", href: "/admin/promotions", icon: ReferralsIcon },
      { label: "Onboarding tour", href: "/admin/onboarding", icon: CompassIcon },
      { label: "Public pages", href: "/admin/pages", icon: CompassIcon },
      { label: "Applications", href: "/admin/program-applications", icon: UsersIcon },
    ],
  },
  {
    label: "Configuration",
    items: [
      { label: "Release controls", href: "/admin/releases", icon: SettingsIcon },
      { label: "Financial config", href: "/admin/financial-config", icon: RatesIcon },
      { label: "Additional expense cards", href: "/admin/card-issue-exceptions", icon: RatesIcon },
      { label: "Card products", href: "/admin/card-products", icon: RatesIcon },
      { label: "Settings", href: "/admin/settings", icon: SettingsIcon },
    ],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/admin" || href === "/admin/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function useMenus(){
  const access=useAdminAccess();
  return NAV_GROUPS.map(g=>({...g,items:g.items.filter(i=>visibleAdminPage(i.href,access))})).filter(g=>g.items.length);
}
const connections:Record<string,string[]>={
 "dashboard/transactions":["dashboard/revenue","dashboard/gmv","operations"],
 "dashboard/gmv":["dashboard/transactions","dashboard/revenue","rates"],
 "dashboard/revenue":["dashboard/finance","dashboard/transactions","financial-config"],
 "dashboard/finance":["funding","operations","audit"],
 "dashboard/business":["customers","approvals","registration","card-issue-exceptions"],
 "dashboard/ops":["operations","providers","releases"],
 "dashboard/agents":["agents","agent-program","referrals"],
 "dashboard/support":["support","operations"],"dashboard/growth":["referrals","promotions","program-applications"],
 customers:["kyc","dashboard/business","approvals","support","audit"],
 kyc:["approvals","customers","kyc-config","audit"],"kyc-config":["kyc","audit"],
 agents:["agent-program","dashboard/agents","approvals"],"agent-program":["agents","dashboard/agents","referrals"],
 operations:["","dashboard/ops","support","audit"],support:["operations","dashboard/support","notifications"],
 registration:["approvals","dashboard/business","audit"],approvals:["","registration","kyc","audit"],
 rates:["providers","marketplace","financial-config","audit"],funding:["dashboard/finance","operations","audit"],
 providers:["rates","marketplace","dashboard/ops","releases"],referrals:["agents","dashboard/growth","promotions"],
 marketplace:["rates","providers","releases"],notifications:["promotions","support","audit"],promotions:["notifications","referrals","dashboard/growth"],
 onboarding:["pages","notifications"],pages:["onboarding","audit"],"program-applications":["approvals","agents","support"],
 releases:["providers","operations","audit"],"card-products":["card-issue-exceptions","financial-config","audit"],
 "card-issue-exceptions":["card-products","dashboard/business","audit"],"financial-config":["rates","card-products","audit"],
 settings:["users","audit","releases"]
};
function SidebarContent({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const groups=useMenus();
  const rail=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const box=rail.current,active=box?.querySelector("[aria-current]");
    if(!box||!active)return;
    const reveal=()=>{
    const bounds=box.getBoundingClientRect(),row=active.getBoundingClientRect();
    if(row.bottom>bounds.bottom||row.top<bounds.top)box.scrollTop+=row.top-bounds.top-bounds.height/2;
    };
    reveal();
    const observer=new ResizeObserver(reveal);
    observer.observe(box);
    return ()=>observer.disconnect();
  },[pathname]);
  return (
    <nav aria-label="Administration" className="flex h-full flex-col px-3 py-6">
      <div className="mb-5 flex items-center gap-2 px-3">
        <Image src="/brand/raviion-v7.svg" width={32} height={32} alt="" className="rounded-lg bg-white p-1"/>
        <span className="font-heading text-base font-bold text-white">raviion<small className="rv-subbrand">Admin</small></span>
      </div>

      <div ref={rail} className="min-h-0 flex-1 space-y-5 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-xs font-bold tracking-wide text-white/70">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                      active ? "bg-raviion-green text-white" : "text-white/80 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}

interface OpsAlertItem {
  id: string;
  type: "ticket" | "provider" | "kyb" | "fraud";
  label: string;
  detail: string;
  href: string;
  created_at: string;
}

const OPS_ALERT_ICON: Record<OpsAlertItem["type"], string> = {
  ticket: "🎫",
  provider: "🔌",
  kyb: "🏢",
  fraud: "🚩",
};

export function AdminShell({ adminEmail, children }: { adminEmail?: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [collapsed,collapse]=useState(false);
  const access=useAdminAccess(),groups=useMenus();
  const area=pathname.replace(/^\/admin\/?/,"");
  const related=(connections[area.startsWith("dashboard/gmv/")?"dashboard/gmv":area]??[])
    .map(k=>groups.flatMap(g=>g.items).find(item=>item.href===(k?"/admin/"+k:"/admin"))).filter((x):x is NonNullable<typeof x>=>!!x);
  const matches = query.trim() ? groups.flatMap(group => group.items)
    .filter(item => item.label.toLowerCase().includes(query.trim().toLowerCase())) : [];
  const [profileOpen, setProfileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [opsTotal, setOpsTotal] = useState(0);
  const [opsItems, setOpsItems] = useState<OpsAlertItem[]>([]);

  const [alertState,alerts]=useState<"loading"|"ready"|"error">("loading");
  useEffect(() => {
    let version=0;
    async function loadOpsAlerts(){
      const current=++version;
      try {
        const res=await fetch("/api/admin/ops-alerts",{cache:"no-store"});
        if(!res.ok) throw Error();
        const data=await res.json();
        if(current!==version)return;
        setOpsTotal(data.total);
        setOpsItems(data.items);
        alerts("ready");
      } catch {
        if(current!==version)return;
        alerts("error");setOpsTotal(0);setOpsItems([]);
      }
    }
    loadOpsAlerts();
    window.addEventListener("admin:refresh",loadOpsAlerts);
    const interval=setInterval(loadOpsAlerts,30000);
    return ()=>{version++;clearInterval(interval);window.removeEventListener("admin:refresh",loadOpsAlerts);};
  }, []);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
  }

  return (
    <div className="rv-admin rv-portal" data-collapsed={collapsed}>
      {/* Desktop fixed sidebar — 272px, full height */}
      <aside className="rv-rail rv-fixed-rail">
        <SidebarContent pathname={pathname} />
      </aside>

      {drawerOpen&&<PortalDrawer label="Administration" close={()=>setDrawerOpen(false)}>
        <SidebarContent pathname={pathname} onNavigate={()=>setDrawerOpen(false)}/>
      </PortalDrawer>}
      <div className="rv-stage">
        <header className="rv-top">
          <button type="button" className="rv-square" onClick={()=>matchMedia("(min-width:1024px)").matches?collapse(!collapsed):setDrawerOpen(true)}
            aria-label="Toggle navigation"><MenuIcon className="h-5 w-5"/></button>
          <div className="rv-find"
            onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setQuery(""); }}
            onKeyDown={event => { if (event.key === "Escape") setQuery(""); }}>
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
            <input type="search" value={query} autoComplete="off" aria-label="Find an admin page"
              onChange={event => setQuery(event.target.value)}
              placeholder="Find tools"
              className="min-h-11 w-full rounded-xl border border-border-soft bg-ivory py-2 pl-9 pr-3 text-sm text-indigo placeholder:text-text-secondary focus:ring-2 focus:ring-indigo" />
            {query.trim() && <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-border-soft bg-white p-1 shadow-lg">
              {matches.length === 0 && <p role="status" className="px-3 py-4 text-sm text-text-secondary">No matching pages</p>}
              {matches.map(item => <Link key={item.href} href={item.href} onClick={() => setQuery("")}
                className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-indigo hover:bg-hover-tint">{item.label}</Link>)}
            </div>}
          </div>

          <span className="rv-staff-role">{access.role.replaceAll("_"," ")}</span>
          <div className="flex shrink-0 items-center justify-end gap-2">
            <div className="relative">
              <button
                onClick={() => {
                  setBellOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative grid h-11 w-11 place-items-center rounded-xl text-indigo hover:bg-hover-tint"
                aria-label="Notifications"
              >
                <BellIcon className="h-5 w-5" />
                {opsTotal > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-white">
                    {opsTotal > 9 ? "9+" : opsTotal}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute -right-14 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] sm:right-0 rounded-xl border border-border-soft bg-white p-1.5 shadow-lg">
                  <p className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-text-secondary">
                    {alertState==="error"?"Alerts unavailable":alertState==="loading"?"Checking alerts…":opsTotal === 0 ? "All clear" : `${opsTotal} item${opsTotal === 1 ? "" : "s"} need attention`}
                  </p>
                  <div className="max-h-80 overflow-y-auto">
                    {alertState==="error"?<button className="p-3 underline" onClick={()=>window.dispatchEvent(new Event("admin:refresh"))}>Try again</button>:alertState==="loading"?null:opsItems.length === 0 ? (
                      <p className="px-3 py-4 text-center text-sm text-text-secondary">Nothing to review right now.</p>
                    ) : (
                      opsItems.map((item) => (
                        <Link
                          key={`${item.type}-${item.id}`}
                          href={item.href}
                          onClick={() => setBellOpen(false)}
                          className="flex items-start gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-hover-tint"
                        >
                          <span className="text-base leading-5">{OPS_ALERT_ICON[item.type]}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-indigo">{item.label}</span>
                            <span className="block truncate text-xs text-text-secondary">{item.detail}</span>
                          </span>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                aria-label="Staff account" aria-expanded={profileOpen}
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-hover-tint"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo/10 text-xs font-bold text-indigo">
                  {(adminEmail ?? "A").slice(0, 2).toUpperCase()}
                </div>
                {adminEmail && (
                  <span className="hidden max-w-[14rem] truncate text-sm font-medium text-indigo md:inline">{adminEmail}</span>
                )}
                <ChevronDownIcon className="hidden h-4 w-4 text-text-secondary md:inline" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-48 rounded-xl border border-border-soft bg-white p-1.5 shadow-lg">
                  <button
                    onClick={logout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-indigo hover:bg-hover-tint"
                  >
                    <LogoutIcon className="h-4 w-4" />
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Full-width content — no centered max-w container on desktop */}
        <main className="konek-workspace mx-auto min-w-0 max-w-[1440px] px-4 py-4 sm:px-6 sm:py-6">
          {pathname==="/admin" && <details className="rv-panel mb-5">
            <summary className="cursor-pointer font-heading text-base font-bold">All admin modules</summary>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {groups.map(group=><section key={group.label}>
                <h2 className="mb-2">{group.label}</h2>
                {group.items.map(item=><Link className="flex min-h-11 items-center gap-3 rounded-xl px-2 font-medium hover:bg-hover-tint" href={item.href} key={item.href}><item.icon className="h-4 w-4"/>{item.label}</Link>)}
              </section>)}
            </div>
          </details>}
          {children}
          {!!related.length&&<section className="rv-related rv-surface mt-6 no-print"><h2>Related actions</h2>
           <nav className="rv-links mt-3" aria-label="Related actions">{related.map(item=><Link key={item.href} href={item.href}>{item.label} →</Link>)}</nav></section>}</main>
      </div>
    </div>
  );
}
