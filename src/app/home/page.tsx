import { HomeLayout } from "@/components/HomeLayout";
import { simulationAllowed } from "@/lib/security/programmes";
import {SpendingPlan} from "@/components/SpendingPlan";
import {Avatar} from "@/components/Avatar";
import {formatMoney,txnTypeLabel,formatDateTime} from "@/lib/format";
import {SPEND_TYPES} from "@/lib/admin/metrics";
import WorkspaceSwitcher from "@/components/WorkspaceSwitcher";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { getKycStatus } from "@/lib/kyc/kycService";
import { query } from "@/lib/db";
import { getUserWalletAccount } from "@/lib/ledger/accounts";
import { getBalance } from "@/lib/ledger/balance";
import { getStreak } from "@/lib/rewards/getStreak";
import { listActiveInAppMessages } from "@/lib/notifications/inAppMessages";
import { NetworkLogo } from "@/components/NetworkLogo";
import PromoCarousel from "@/components/PromoCarousel";
import { SetupCard } from "@/components/SetupCard";
import { BalanceHero } from "@/components/BalanceHero";
import { OnboardingWrapper } from "@/components/OnboardingWrapper";
import {
  IconAirtime,
  MONEY_SHORTCUTS, IconBusiness, IconSchool,
  IconData,
  IconElectricity,
  IconEsim,
  IconGlobe,
  IconDollar,
  IconCard,
  IconGift,
  IconCable,
  IconExam,
  IconBetting,
  IconLink,
  IconBell,
  IconChevronRight,
  SERVICE_COLORS,
} from "@/components/icons";


const GLOBAL_ACTIONS = [
  { key: "esim", label: "eSIM", Icon: IconEsim, href: "/marketplace" },
  { key: "intl", label: "Int'l Top-Up", Icon: IconGlobe, href: "/buy/intl-topup" },
  { key: "global-data", label: "Data Top-Up", Icon: IconData, href: "/buy/data-topup" },
  { key: "dollar", label: "Global Accounts", Icon: IconDollar, href: "/wallet/dollar-account" },
  { key: "card", label: "Card", Icon: IconCard, href: "/cards" },
];


const LOCAL_ACTIONS = [
  { key: "airtime", label: "Airtime", Icon: IconAirtime, href: "/buy/airtime" },
  { key: "data", label: "Data", Icon: IconData, href: "/buy/data" },
  { key: "cable", label: "Cable TV", Icon: IconCable, href: "/buy/cable" },
  { key: "electricity", label: "Electricity", Icon: IconElectricity, href: "/buy/electricity" },
  { key: "router", label: "Router / MiFi", Icon: IconLink, href: "/buy/router-mifi" },
  { key: "exam", label: "Exam Pins", Icon: IconExam, href: "/buy/exam-pin" },
  { key: "betting", label: "Betting", Icon: IconBetting, href: "/buy/betting" },
  { key: "gift", label: "Gift Cards", Icon: IconGift, href: "/buy/gift-card" },
];


function Services() {
  const global = simulationAllowed()
    ? [...GLOBAL_ACTIONS, {key: "exam", label: "Education", Icon: IconSchool, href: "/education"}]
    : GLOBAL_ACTIONS;
  return <>
    <nav aria-label="Money and business" className="mt-2 grid grid-cols-4 gap-1">
      {[...MONEY_SHORTCUTS, {key:"business", label:"Business", href:"/business", Icon:IconBusiness, tint:SERVICE_COLORS.gift}].map(({key, label, href, Icon, tint}) => (
        <Link key={key} href={href} className="raviion-tile flex min-w-0 flex-col items-center gap-2 py-1 text-center text-[11px] font-semibold text-indigo sm:text-xs">
          <span className="grid h-11 w-11 place-items-center rounded-full" style={{backgroundColor:tint.bg,color:tint.fg}}>
            <Icon aria-hidden className="h-[22px] w-[22px]" />
          </span>
          {label}
        </Link>
      ))}
    </nav>
    {[{title: "Bills & top-ups", items: LOCAL_ACTIONS}, {title: "Global services", items: global}].map(({title, items}, index) => (
      <div key={title} className="mt-4 border-t border-indigo/10 pt-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-indigo">{title}</h2>
          {index === 0 && <Link href="/connect" className="flex min-h-11 items-center gap-1 text-xs font-semibold text-raviion-green">More <IconChevronRight className="h-4 w-4" /></Link>}
        </div>
        <div className={`grid grid-cols-3 gap-x-1 gap-y-4 ${index === 0 ? "min-[360px]:grid-cols-4" : global.length === 6 ? "sm:grid-cols-3" : "sm:grid-cols-5"}`}>
          {items.map(({key, label, Icon, href}) => {
            const tone = SERVICE_COLORS[key] ?? SERVICE_COLORS.more;
            return <Link key={key} href={href} className="raviion-tile group flex min-w-0 flex-col items-center gap-2 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-full transition-transform group-hover:scale-105" style={{backgroundColor: tone.bg, color: tone.fg}}>
                <Icon aria-hidden className="h-[22px] w-[22px]" />
              </span>
              <span className="text-[11px] font-semibold leading-4 text-indigo sm:text-xs">{label}</span>
            </Link>;
          })}
        </div>
      </div>
    ))}
  </>;
}

interface RecentPurchase {
  type:
    | "airtime"
    | "data"
    | "cable"
    | "electricity"
    | "exam_pin"
    | "betting"
    | "intl_topup";

  amount_minor: string;

  recipient: {
    phone: string;
    network: string;
    planExternalId?: string;
    displayAmountMinor?: number;
  };
}



interface Beneficiary {
  id: string;
  label: string;
  service_type: string;
  details: {
    phone?: string;
    network?: string;
  };
}



function greeting() {

  const h = new Date().getHours();

  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";

  return "Good evening";
}



export default async function HomeDashboard() {


  const userId = await getSessionUserId();


  if (!userId) redirect("/login");



  const [
    rows,
    balanceMinor,
    streak,
    bizRows,
    carousel,
    recent,
    latest,
    spend,
    beneficiaries,
    kyc,
  ] = await Promise.all([


    query<{
      phone: string;
      full_name: string | null;
      avatar_url:string|null;
    }>(
      `SELECT phone, full_name, avatar_url FROM users WHERE id = $1`,
      [userId]
    ).then((r)=>r.rows),



    getUserWalletAccount(userId,"NGN")
      .then((acc)=>getBalance(acc)),



    getStreak(userId),



    query<{
      id:string;
      legal_name:string;
    }>(
      `SELECT id, legal_name
       FROM business_accounts
       WHERE owner_user_id = $1`,
       [userId]
    ).then((r)=>r.rows),



    listActiveInAppMessages(),



    query<RecentPurchase>(
      `SELECT * FROM (SELECT DISTINCT ON (recipient->>'phone', type)
       type,
       amount_minor,created_at,
       recipient
       FROM transactions
       WHERE user_id = $1
       AND type IN (
       'airtime',
       'data',
       'cable',
       'electricity',
       'exam_pin',
       'betting',
       'intl_topup'
       )
       AND status='delivered'
       ORDER BY recipient->>'phone',
       type,
       created_at DESC) AS purchases ORDER BY created_at DESC
       LIMIT 4`,
       [userId]
    ).then((r)=>r.rows),



    query<{id:string;type:string;amount_minor:string;currency:string;updated_at:string}>(
      "SELECT id,type,amount_minor,currency,updated_at FROM transactions WHERE user_id=$1 AND status='delivered' AND recipient->>'businessAccountId' IS NULL ORDER BY updated_at DESC,id DESC LIMIT 4",[userId]
    ).then(r=>r.rows),
    query<{spent:string}>("SELECT COALESCE(SUM(amount_minor),0) spent FROM transactions WHERE user_id=$1 AND type=ANY($2::text[]) AND currency='NGN' AND status='delivered' AND created_at>=date_trunc('month',now()) AND recipient->>'businessAccountId' IS NULL",[userId,SPEND_TYPES]).then(r=>Number(r.rows[0].spent)),
    query<Beneficiary>(
      `SELECT id,
      label,
      service_type,
      details
      FROM beneficiaries
      WHERE user_id=$1
      ORDER BY pinned DESC, created_at DESC
      LIMIT 6`,
      [userId]
    ).then((r)=>r.rows),



    getKycStatus(userId),


  ]);



  // Identity is verified via BVN OR NIN — either reaches the transact tier.
  const walletAllowed = kyc.bvnVerified || kyc.ninVerified || kyc.tier >= 1;

  // Multi-currency wallet balances for the dashboard balance card (NGN already
  // fetched above as balanceMinor). USD/GBP/EUR wallets are created on demand.
  const [usdMinor, gbpMinor, eurMinor] = await Promise.all(
    (["USD", "GBP", "EUR"] as const).map((c) => getUserWalletAccount(userId, c).then(getBalance))
  );
  const walletBalances = [
    { currency: "NGN" as const, flag: "🇳🇬", minor: balanceMinor },
    { currency: "USD" as const, flag: "🇺🇸", minor: usdMinor },
    { currency: "GBP" as const, flag: "🇬🇧", minor: gbpMinor },
    { currency: "EUR" as const, flag: "🇪🇺", minor: eurMinor },
  ];



  const phone = rows[0]?.phone;


  const firstName =
    rows[0]?.full_name?.split(" ")[0]
    ||
    phone?.slice(-4)
    ||
    "there";



  const business = bizRows[0] ?? null;const BUY_PATH: Record<RecentPurchase["type"], string> = {
    airtime: "/buy/airtime",
    data: "/buy/data",
    cable: "/buy/cable",
    electricity: "/buy/electricity",
    exam_pin: "/buy/exam-pin",
    betting: "/buy/betting",
    intl_topup: "/buy/intl-topup",
  };


  function repeatHref(txn: RecentPurchase) {

    const p = new URLSearchParams({
      network: txn.recipient.network,
      phone: txn.recipient.phone,
    });


    if (
      txn.type === "airtime" ||
      txn.type === "electricity" ||
      txn.type === "betting"
    ) {

      p.set(
        "amountMinor",
        txn.amount_minor
      );

    } else if (
      txn.type === "intl_topup" &&
      txn.recipient.displayAmountMinor
    ) {

      p.set(
        "amountMinor",
        String(txn.recipient.displayAmountMinor)
      );

    } else if (
      txn.recipient.planExternalId
    ) {

      p.set(
        "planExternalId",
        txn.recipient.planExternalId
      );

    }


    return `${BUY_PATH[txn.type]}?${p.toString()}`;

  }



  function beneficiaryHref(
    b: Beneficiary
  ) {

    const p = new URLSearchParams();


    if (b.details.network)
      p.set(
        "network",
        b.details.network
      );


    if (b.details.phone)
      p.set(
        "phone",
        b.details.phone
      );


    const path =
      b.service_type === "intl_topup"
        ? "/buy/intl-topup"
        : `/buy/${b.service_type}`;


    return `${path}?${p.toString()}`;

  }





  return (

    <main className="rv-home min-h-screen bg-background pb-28">

      <div className="mx-auto max-w-6xl px-1 sm:px-4 lg:px-8">

      <header className="flex items-center justify-between px-4 pb-3 pt-5 sm:px-2 lg:pb-6 lg:pt-10">

        <Link href="/profile" className="flex min-w-0 items-center gap-3">
          <Avatar value={rows[0]?.avatar_url} name={firstName} size={44}/>
          <div className="min-w-0">
            <p className="text-xs font-medium text-text-secondary">{greeting()},</p>
            <h1 className="truncate text-xl font-bold capitalize text-indigo">{firstName}</h1>
          </div>
        </Link>
        <div className="flex items-center gap-2">


          <Link
            href="/notifications"
            aria-label="Notifications"
            className="raviion-tile flex h-11 w-11 items-center justify-center rounded-full bg-white raviion-card-shadow"
          >

            <IconBell className="h-5 w-5 text-indigo" />

          </Link>



          <Link
            href="/rewards"
            aria-label="Rewards"
            className="raviion-tile flex h-11 w-11 items-center justify-center rounded-full bg-raviion-green/10 raviion-card-shadow"
          >

            <IconGift className="h-5 w-5 text-raviion-green" />

          </Link>


        </div>


      </header>
      <div className="px-5 sm:px-2">
        <WorkspaceSwitcher/>
      </div>





      {!walletAllowed && (

        <section className="mb-4 px-5 sm:px-2">


          <Link
            href="/kyc"
            className="raviion-tile block rounded-2xl border border-gold/40 bg-gold/15 px-5 py-4"
          >

            <p className="mb-0.5 font-heading font-semibold text-indigo">
              Verify your identity to get started
            </p>


            <p className="text-sm text-indigo/70">

              A quick verification unlocks funding, payments and eSIMs.
              Takes under a minute →

            </p>


          </Link>


        </section>

      )}






      <HomeLayout account={userId} summary={<div className="min-w-0 space-y-4">
      <section>
        <BalanceHero balances={walletBalances} walletAllowed={walletAllowed} streak={streak} />
      </section>

      {/* Complete your setup (hides itself at 100%) */}
      <div>
        <SetupCard />
      </div>

      {carousel.length > 0 && (

        <section className="flex gap-3 overflow-x-auto">

          {carousel.map((m)=>(

            <Link

              key={m.id}

              href={m.url && /^https?:\/\//i.test(m.url) ? m.url : "#"}

              className="raviion-tile w-64 shrink-0 rounded-2xl border border-indigo/5 bg-white px-5 py-4 text-indigo shadow-sm"

            >

              <p className="font-heading text-sm font-bold">
                {m.title}
              </p>

              <p className="mt-1 text-xs text-indigo/60">
                {m.message}
              </p>

            </Link>

          ))}

        </section>

      )}
      </div>} widgets={{
        actions: <section className="rounded-2xl border border-indigo/10 bg-white px-3 pb-5 pt-2 shadow-sm sm:px-5">

        <Services /></section>,
        favourites: beneficiaries.length > 0 ? (

        <section className="rv-panel">

          <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-raviion-green">Family Hub</p>
          <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-indigo">

            Favourites

          </h2>
          </div>

          <div className="flex gap-3 overflow-x-auto">

            {beneficiaries.map((b)=>(

              <Link

                key={b.id}

                href={beneficiaryHref(b)}

                className="raviion-tile flex shrink-0 items-center gap-3 rounded-2xl border border-indigo/[0.06] bg-white px-4 py-3 shadow-sm"

              >

                <NetworkLogo

                  network={b.details.network}

                  size={40}

                />

                <div>

                  <p className="max-w-[96px] truncate text-sm font-semibold text-indigo">

                    {b.label}

                  </p>

                  <p className="text-xs text-indigo/55">

                    Renew {b.service_type.replace("_"," ")}

                  </p>

                </div>

              </Link>

            ))}

          </div>

        </section>

      ) : <section className="rv-panel"><h2>Favourites</h2>
          <p className="my-2 text-sm text-text-secondary">Your saved recipients will appear here.</p>
          <Link href="/connect" className="text-sm font-semibold text-[#5144dc]">Explore services →</Link>
        </section>,
        plan: <SpendingPlan account={userId} spent={spend}/>,
        recent: <section className="rv-panel">
        <div className="flex items-center justify-between"><h2>Recent activity</h2><Link href="/transactions" className="text-sm font-semibold text-raviion-green">View all →</Link></div>
        {!latest.length&&<p>Your completed transactions will appear here.</p>}
        {latest.map(t=><Link className="flex justify-between gap-3 border-t border-border-soft py-3 text-sm" key={t.id} href={"/wallet/receipt/"+t.id}>
        <div><b>{txnTypeLabel(t.type)}</b><p className="text-xs text-text-secondary">{formatDateTime(t.updated_at)}</p></div>
        <div className="text-right"><strong>{formatMoney(t.amount_minor,t.currency)}</strong><p className="text-xs text-emerald-700">Completed</p></div></Link>)}
      </section>,
        repeat: recent.length > 0 && (

        <section className="rv-panel">

          <div className="mb-4 flex items-center justify-between">
          <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-raviion-green">Activity</p>
          <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-indigo">

            Repeat a purchase

          </h2>
          </div>
          <Link href="/transactions" className="text-sm font-semibold text-indigo/55 hover:text-indigo">See all →</Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">

            {recent.map((txn,i)=>(

              <Link

                key={i}

                href={repeatHref(txn)}

                className="raviion-tile flex min-w-0 items-center gap-3 rounded-2xl border border-indigo/[0.06] bg-white px-4 py-3.5 shadow-sm hover:shadow-md"

              >

                <NetworkLogo

                  network={txn.recipient.network}

                  size={32}

                />

                <div>

                  <p className="text-sm font-semibold capitalize text-indigo">

                    {txn.type.replace("_"," ")}

                  </p>

                  <p className="text-xs text-indigo/55">

                    {txn.recipient.phone}
                    {" · "}
                    ₦{(Number(txn.amount_minor)/100).toLocaleString()}

                  </p>

                </div>

              </Link>

            ))}

          </div>

        </section>

      ),
        discover: <PromoCarousel />,
      }}/>

      {business && (

        <section className="mt-8 px-5 sm:px-2">


          <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-raviion-green">Workspace</p>
          <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-indigo">

            Business

          </h2>
          </div>



          <Link

            href="/business"

            className="raviion-tile block rounded-2xl border border-indigo/[0.06] bg-white px-4 py-4 shadow-sm"

          >

            <p className="text-sm font-semibold text-indigo">

              {business.legal_name}

            </p>


            <p className="text-xs text-indigo/60">

              Bulk airtime & data for your team →

            </p>


          </Link>


        </section>

      )}

      </div>

      <OnboardingWrapper />


    </main>

  );

}
