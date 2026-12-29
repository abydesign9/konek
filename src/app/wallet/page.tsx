import {sampleAccount} from "@/lib/demo/receiving";
import {SampleWallet} from "@/components/CustomerPayments";
import {desk} from "@/lib/demo/service";
import { formatMoney, txnTypeLabel, TXN_STATUS_LABEL } from "@/lib/format";
import Link from "next/link";
import {personal} from "@/lib/profile/personal";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { getUserWalletAccount } from "@/lib/ledger/accounts";
import { getBalance } from "@/lib/ledger/balance";
import { IconHistory, IconWallet, IconGlobe, IconChevronRight } from "@/components/icons";
import { getKycStatus } from "@/lib/kyc/kycService";
import {BalanceHero} from "@/components/BalanceHero";
import {Tiles} from "@/components/V7Panels";
import {V7Icon} from "@/components/V7Icon";
import {PageHeader} from "@/components/PageHeader";
import WalletInsights from "@/components/WalletInsights";
import BalanceVisibility from "@/components/BalanceVisibility";

interface RecentTxn {
  id: string;
  type: string;
  status: string;
  amount_minor: string;
  currency: string;
  created_at: string;
}


function WalletActions() {
  return (
      <section className="mt-5 px-4">
        <h2 className="mb-2 text-base font-bold text-indigo">Wallet tools</h2>
        <div className="divide-y divide-indigo/10 overflow-hidden rounded-2xl bg-white raviion-card-shadow">
          {[
            {href: "/wallet/recurring", title:"Recurring payments",Icon:IconHistory},
            {href: "/wallet/history", title:"Wallet history",Icon:IconWallet},
            {href: "/wallet/money", title: "Receive, exchange and send money", Icon: IconGlobe},
            {href: "/wallet/activity", title: "NGN deposits and withdrawals", Icon: IconWallet},
            {href: "/wallet/recovery", title: "Find a payment", Icon: IconHistory},
          ].map(({href,title,Icon}) => <Link key={href} href={href} className="raviion-tile flex items-center gap-3 px-3 py-3 text-sm font-semibold text-indigo">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo/5"><Icon aria-hidden className="h-5 w-5" /></span>
            <span className="flex-1">{title}</span>
            <IconChevronRight className="h-4 w-4 shrink-0 text-indigo/50" />
          </Link>)}
        </div>
      </section>
  );
}

export default async function WalletPage() {

  const userId = await getSessionUserId();

  if (!userId) redirect("/login");
  const saved=await personal(userId);
  if(process.env.NEXT_PUBLIC_TEST_CHECKOUT==="true"){
    const initial=await desk(userId,"personal");
    return <SampleWallet initial={initial} account={sampleAccount(userId)}><WalletInsights saved={saved.goal} account={userId} funds={initial.state.savings??0}/></SampleWallet>;
  }


  // Central KYC verification source. Identity is verified via BVN OR NIN — either
  // reaches the transact tier, so the wallet must not demand BVN specifically.
  const kyc = await getKycStatus(userId);

  const walletAllowed = kyc.bvnVerified || kyc.ninVerified || kyc.tier >= 1;



  // BVN gate
  if (!walletAllowed) {

    return (

      <main className="min-h-screen bg-background pb-28">
      <div className="mx-auto max-w-lg">

        <PageHeader title="Wallets" backHref="/home" right={<Link className="v7-open" href="/transactions" aria-label="Search activity"><V7Icon name="search"/></Link>}/>



        <section className="px-5">

          <div className="rounded-3xl bg-white border border-indigo/10 p-6">


            <div className="text-4xl mb-4">
              🔐
            </div>



            <h2 className="text-xl font-bold text-indigo mb-2">

              Verify your identity

            </h2>



            <p className="text-sm text-indigo/60 mb-6">

              Choose an available identity check before
              creating and funding your Raviion wallet.

            </p>



            <Link

              href="/kyc"

              className="block rounded-xl bg-indigo text-white text-center py-3 font-semibold"

            >

              View verification options

            </Link>


          </div>


        </section>



        <WalletActions />
        <div id="goals" className="scroll-mt-20"><WalletInsights saved={saved.goal} account={userId} /></div>

        </div>

      </main>

    );

  }



  // Only verified users reach wallet creation/loading


  const ngnAccountId =
    await getUserWalletAccount(userId, "NGN");


  const ngnBalanceMinor =
    await getBalance(ngnAccountId);



  const { rows: accounts } = await query<{id:string;currency:"USD"|"EUR"|"GBP"}>(
    "SELECT id,currency FROM ledger_accounts WHERE owner_type='user' AND owner_id=$1 AND currency IN ('USD','EUR','GBP') AND kind='wallet' ORDER BY currency='USD' DESC,currency DESC",
    [userId]
  );
  const flags={USD:"🇺🇸",GBP:"🇬🇧",EUR:"🇪🇺"};
  const balances=[{currency:"NGN" as const,flag:"🇳🇬",minor:ngnBalanceMinor},...await Promise.all(accounts.map(async a=>({
    currency:a.currency,flag:flags[a.currency],minor:await getBalance(a.id)
  })))];




  const { rows: recent } =
    await query<RecentTxn>(
      `SELECT id, type, status, amount_minor, currency, created_at
       FROM transactions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 5`,
      [userId]
    );



  return (

    <main className="min-h-screen bg-background pb-28">
      <div className="mx-auto max-w-lg">

      <PageHeader title="Wallets" backHref="/home" right={<Link className="v7-open" href="/transactions" aria-label="Search activity"><V7Icon name="search"/></Link>}/>




      <div className="rv-wallet-grid">
      <div>
      <div className="v7-stack">
        <BalanceHero balances={balances} walletAllowed={walletAllowed} streak={0}/>
        <Tiles items={[
          ["Withdraw","/wallet/withdraw","arrow-up-right"],["Convert","/wallet/money?tab=Exchange","arrow-left-right"],
          ["Activity","/transactions","history"],["Goals","#goals","target"]
        ]}/>
        <section className="rv-panel v7-menu"><h2>Your accounts</h2>
          {(["NGN","USD","GBP","EUR"] as const).map(currency=>{
            const balance=balances.find(b=>b.currency===currency);
            return <div key={currency} className="v7-account">
              <Link className="flex flex-1 items-center gap-2" href={currency==="NGN"?"/wallet/naira-account":currency==="USD"?"/wallet/dollar-account":"/wallet/global-account/"+currency}>
                <span className="v7-icon"><V7Icon name="landmark"/></span>
                <span>{currency==="NGN"?"Naira":currency==="USD"?"Dollar":"Global"} account<small>{currency}</small></span>
              </Link>
              {balance&&<BalanceVisibility amount={formatMoney(balance.minor,currency)}/>}
            </div>;
          })}
        </section>
      </div>
      <WalletActions />

      </div>
      <div>
      <section className="mt-5 px-4">


        <div className="mb-3 flex items-center justify-between">

          <p className="text-base font-bold text-indigo">
            Recent activity
          </p>


          <Link

            href="/wallet/history"

            className="text-xs font-semibold text-indigo/60"

          >
            See all
          </Link>


        </div>




        {recent.length === 0 ? (

          <p className="rounded-2xl bg-white raviion-card-shadow px-4 py-6 text-center text-sm text-indigo/50">

            No transactions yet.

          </p>


        ) : (

          <div className="divide-y divide-indigo/10 overflow-hidden rounded-2xl bg-white raviion-card-shadow">


            {recent.map((t) => (

              <Link

                key={t.id}

                href={`/wallet/receipt/${t.id}`}

                className="flex items-center justify-between gap-3 px-4 py-3 raviion-tile"

              >

                <div className="min-w-0">

                  <p className="truncate text-sm font-semibold capitalize text-indigo">

                    {txnTypeLabel(t.type)}

                  </p>


                  <p className="text-xs text-indigo/55">

                    {new Date(t.created_at).toLocaleDateString("en-NG", {day: "numeric", month: "short", year: "numeric"})} · {TXN_STATUS_LABEL[t.status] ?? t.status}

                  </p>


                </div>


                <div className="flex max-w-[48%] items-center gap-2 break-all text-right">

                  <p className="text-sm font-semibold text-indigo">

                    {formatMoney(t.amount_minor, t.currency)}
                  </p>


                  <IconChevronRight className="h-4 w-4 text-indigo/30" />

                </div>


              </Link>

            ))}


          </div>

        )}


      </section>



      <div id="goals" className="scroll-mt-20"><WalletInsights saved={saved.goal} account={userId} /></div>
      </div>
      </div>

      </div>

    </main>

  );

}
