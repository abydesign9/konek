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
    beneficiaries,
    kyc,
  ] = await Promise.all([


    query<{
      phone: string;
      full_name: string | null;
    }>(
      `SELECT phone, full_name FROM users WHERE id = $1`,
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
      `SELECT DISTINCT ON (recipient->>'phone', type)
       type,
       amount_minor,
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
       created_at DESC
       LIMIT 4`,
       [userId]
    ).then((r)=>r.rows),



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

    <main className="min-h-screen bg-[#f7f8f6] pb-28">

      <div className="mx-auto max-w-6xl px-1 sm:px-4 lg:px-8">

      <header className="flex items-center justify-between px-5 pb-4 pt-7 sm:px-2 lg:pb-6 lg:pt-10">

        <div>

          <p className="font-body text-sm font-medium text-indigo/55">
            {greeting()},
          </p>


          <h1 className="font-heading text-2xl font-bold capitalize tracking-tight text-indigo sm:text-3xl">
            {firstName} 👋
          </h1>

        </div>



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






      <div className="grid gap-6 px-5 pt-4 sm:px-2 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,.96fr)] lg:items-start lg:gap-8">
      <div className="space-y-5">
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
      </div>
      <div className="space-y-6">
      <section className="rounded-3xl border border-indigo/[0.06] bg-white p-5 shadow-sm sm:p-6">

        <div className="mb-5">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-raviion-green">
          Go global
        </p>
        <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-indigo">Around the world</h2>
        </div>

        <div className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4">

          {GLOBAL_ACTIONS.map(({key,label,Icon,href})=>{

            const c =
              SERVICE_COLORS[key] ??
              SERVICE_COLORS.more;


            return (

              <Link

                key={key}

                href={href}

                className="group flex flex-col items-center gap-2 rounded-2xl py-1 text-center transition-colors hover:bg-[#f7f8f6]"

              >

                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105"
                  style={{
                    backgroundColor:c.bg
                  }}
                >

                  <Icon
                    className="h-6 w-6"
                    style={{
                      color:c.fg
                    }}
                  />

                </div>


                <span className="max-w-[84px] text-center text-xs font-semibold leading-tight text-indigo">

                  {label}

                </span>


              </Link>

            );

          })}


        </div>




        <div className="mb-5 mt-8 border-t border-indigo/10 pt-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-raviion-green">

          Bills &amp; top-ups

        </p>
        <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-indigo">Everyday essentials</h2>
        </div>




        <div className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4">


          {LOCAL_ACTIONS.map(({key,label,Icon,href})=>{


            const c =
              SERVICE_COLORS[key] ??
              SERVICE_COLORS.more;



            return (

              <Link

                key={key}

                href={href}

                className="group flex flex-col items-center gap-2 rounded-2xl py-1 text-center transition-colors hover:bg-[#f7f8f6]"

              >

                <div

                  className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105"

                  style={{
                    backgroundColor:c.bg
                  }}

                >

                  <Icon

                    className="h-6 w-6"

                    style={{
                      color:c.fg
                    }}

                  />

                </div>


                <span className="max-w-[84px] text-center text-xs font-semibold leading-tight text-indigo">

                  {label}

                </span>


              </Link>

            );

          })}



          <Link

            href="/connect"

            className="group flex flex-col items-center gap-2 rounded-2xl py-1 text-center"

          >

            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-hover-tint">

              <IconChevronRight className="h-6 w-6 text-indigo/60"/>

            </div>


            <span className="max-w-[84px] text-center text-xs font-semibold leading-tight text-indigo/60">

              More

            </span>


          </Link>


        </div>


      </section>





      <div>

        <PromoCarousel />

      </div>
      </div>
      </div>





      {recent.length > 0 && (

        <section className="mt-8 px-5 sm:px-2">


          <div className="mb-4 flex items-center justify-between">
          <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-raviion-green">Activity</p>
          <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-indigo">

            Recent transactions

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

      )}






      {beneficiaries.length > 0 && (

        <section className="mt-8 px-5 sm:px-2">


          <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-raviion-green">People</p>
          <h2 className="mt-1 font-heading text-lg font-bold tracking-tight text-indigo">

            Family Hub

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

      )}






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
