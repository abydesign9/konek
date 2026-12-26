import {simulationAllowed} from "@/lib/security/programmes";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import {
  IconAirtime,
  MONEY_SHORTCUTS, IconBusiness, IconSchool, IconRepeat, IconFindPayment, IconCard, IconReceive,
  IconData,
  IconCable,
  IconElectricity,
  IconExam,
  IconBetting,
  IconGift,
  IconGlobe,
  IconEsim,
  IconWallet,
  IconChevronRight,
  SERVICE_COLORS,
} from "@/components/icons";

const TELCO = ["/brand/telco_mtn.png", "/brand/telco_airtel.png", "/brand/telco_glo.png", "/brand/telco_9mobile.png"];
const CABLE = ["/brand/telco_dstv.png", "/brand/telco_gotv.png", "/brand/telco_startimes.png"];

const CONNECTIVITY: { key: string; label: string; sub: string; Icon: typeof IconAirtime; href: string; logos?: string[] }[] = [
  { key: "airtime", label: "Airtime", sub: "Top up any network", Icon: IconAirtime, href: "/buy/airtime", logos: TELCO },
  { key: "data", label: "Data", sub: "Bundles for every carrier", Icon: IconData, href: "/buy/data", logos: TELCO },
  { key: "esim", label: "eSIM", sub: "Travel data, activated in seconds", Icon: IconEsim, href: "/marketplace" },
  { key: "router", label: "Router & MiFi", sub: "Portable internet devices & data", Icon: IconData, href: "/buy/router-mifi" },
  { key: "intl", label: "Intl. top-up", sub: "Send credit abroad", Icon: IconGlobe, href: "/buy/intl-topup" },
  { key: "global-data", label: "Data Top-Up", sub: "Mobile data for numbers abroad", Icon: IconData, href: "/buy/data-topup" },
  { key: "cable", label: "Cable TV", sub: "DStv, GOtv, StarTimes", Icon: IconCable, href: "/buy/cable", logos: CABLE },
  { key: "electricity", label: "Electricity", sub: "Prepaid & postpaid tokens", Icon: IconElectricity, href: "/buy/electricity" },
  { key: "exam", label: "Exam Pins", sub: "WAEC, NECO, JAMB", Icon: IconExam, href: "/buy/exam-pin" },
  { key: "betting", label: "Betting", sub: "Fund a betting wallet", Icon: IconBetting, href: "/buy/betting" },
  { key: "gift", label: "Gift Cards", sub: "Amazon, Steam, iTunes & more", Icon: IconGift, href: "/buy/gift-card" },
];

const FINANCE = [
  { key: "naira", label: "Naira Account", sub: "Your account number to get paid", Icon: IconWallet, href: "/wallet/naira-account" },
  { key: "dollar", label: "USD Account", sub: "Receive and hold dollars", Icon: IconGlobe, href: "/wallet/dollar-account" },
  { key: "cards", label: "Cards", sub: "Virtual card for online spend", Icon: IconCard, href: "/cards" },
  { key: "wallet", label: "Wallet", sub: "Fund, balance & history", Icon: IconWallet, href: "/wallet" },
];

const EARN = [
  { key: "agent", label: "Become an Agent", sub: "Sell Raviion services, earn commission", Icon: IconWallet, href: "/agent" },
  { key: "invite", label: "Invite & Earn", sub: "Refer friends, get rewarded", Icon: IconGift, href: "/invite" },
];

function Row({ label, sub, Icon, href, tint }: { label: string; sub: string; Icon: typeof IconAirtime; href: string; tint: { bg: string; fg: string } }) {
  return (
    <Link href={href} className="raviion-tile flex min-w-0 items-center gap-3 px-4 py-3 hover:bg-indigo/5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: tint.bg }}>
        <Icon className="h-5 w-5" style={{ color: tint.fg }} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-indigo">{label}</span>
        <span className="mt-0.5 block text-xs leading-4 text-indigo/70">{sub}</span>
      </span>
      <IconChevronRight className="h-4 w-4 shrink-0 text-indigo/30" />
    </Link>
  );
}

export default async function ConnectPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect("/login");

  const { rows: bizRows } = await query<{ id: string }>(
    `SELECT id FROM business_accounts WHERE owner_user_id = $1`,
    [userId]
  );
  const hasBusiness = bizRows.length > 0;

  return (
    <main className="min-h-screen bg-background pb-28">
      <div className="mx-auto w-full max-w-lg">
        <header className="px-4 pb-1 pt-6">
          <h1 className="text-2xl font-bold text-indigo">Services</h1>
        </header>
        <section className="mt-4 px-4">
          <h2 className="mb-2 text-base font-bold text-indigo">Money & payments</h2>
          <div className="grid grid-cols-3 gap-x-1 gap-y-4 rounded-2xl bg-white px-2 py-4 raviion-card-shadow">
            {[
              ...MONEY_SHORTCUTS,
              {key:"receive",label:"Receive",href:"/wallet/money?tab=Receive",Icon:IconReceive,tint:SERVICE_COLORS.esim},
              {key:"repeat",label:"Recurring top-ups",href:"/wallet/recurring",Icon:IconRepeat,tint:SERVICE_COLORS.gift},
              {key:"recover",label:"Find payment",href:"/wallet/recovery",Icon:IconFindPayment,tint:SERVICE_COLORS.wallet},
            ].map(({key, label, href, Icon, tint}) => (
              <Link key={key} href={href} className="raviion-tile flex min-w-0 flex-col items-center gap-1.5 text-center text-xs font-semibold text-indigo">
                <span className="grid h-11 w-11 place-items-center rounded-full" style={{backgroundColor:tint.bg,color:tint.fg}}>
                  <Icon aria-hidden className="h-[22px] w-[22px]" />
                </span>{label}
              </Link>
            ))}
          </div>
        </section>
        {[
          { title: "Phone & internet", items: CONNECTIVITY.slice(0, 6) },
          { title: "Bills & vouchers", items: simulationAllowed() ? [...CONNECTIVITY.slice(6), {key:"exam", label:"Education", sub:"School fees, sponsors and study costs", Icon:IconSchool, href:"/education", logos:undefined}] : CONNECTIVITY.slice(6) },
        ].map(group => (
          <section key={group.title} className="mt-4 px-4">
            <h2 className="mb-2 text-base font-bold text-indigo">{group.title}</h2>
            <div className="grid grid-cols-3 gap-x-1 gap-y-4 rounded-2xl bg-white px-2 py-4 raviion-card-shadow">
              {group.items.map(({key, href, label, Icon, sub, logos}) => {
                const tint = SERVICE_COLORS[key] ?? SERVICE_COLORS.data;
                return <Link href={href} key={key} title={sub} className="raviion-tile flex min-w-0 flex-col items-center gap-1.5 text-center">
                  <span className="grid h-11 w-11 place-items-center rounded-full" style={{backgroundColor:tint.bg,color:tint.fg}}>
                    <Icon aria-hidden className="h-[22px] w-[22px]" />
                  </span>
                  <span className="text-xs font-semibold leading-4 text-indigo">{label}</span>
                  <span className="sr-only">{sub}</span>
                  {logos && <span className="hidden gap-1 sm:flex">
                    {logos.map(src => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={src} alt="" src={src} className="h-4 w-4 rounded-full" />
                    ))}
                  </span>}
                </Link>;
              })}
            </div>
          </section>
        ))}
        <section className="mt-5 px-4">
          <p className="mb-2 text-base font-bold text-indigo">Finance</p>
          <div className="divide-y divide-indigo/10 overflow-hidden rounded-2xl bg-white raviion-card-shadow">
            {FINANCE.map((item) => (
              <Row key={item.key} label={item.label} sub={item.sub} Icon={item.Icon} href={item.href} tint={SERVICE_COLORS.wallet} />
            ))}
          </div>
        </section>

        <section className="mt-5 px-4">
          <p className="mb-2 text-base font-bold text-indigo">Rewards & referrals</p>
          <div className="divide-y divide-indigo/10 overflow-hidden rounded-2xl bg-white raviion-card-shadow">
            {EARN.map((item) => (
              <Row key={item.key} label={item.label} sub={item.sub} Icon={item.Icon} href={item.href} tint={SERVICE_COLORS.rewards ?? SERVICE_COLORS.more} />
            ))}
          </div>
        </section>

        <section className="mt-5 px-4">
          <p className="mb-2 text-base font-bold text-indigo">Business</p>
          <div className="divide-y divide-indigo/10 overflow-hidden rounded-2xl bg-white raviion-card-shadow">
            <Row
              label={hasBusiness ? "Business hub" : "Open a business account"}
              sub={hasBusiness ? "Accounts, cards, vendors, team and payroll" : "Register your company and get business accounts & cards"}
              Icon={IconBusiness}
              href="/business"
              tint={SERVICE_COLORS.intl}
            />
          </div>
        </section>
      </div>
    </main>
  );
}
