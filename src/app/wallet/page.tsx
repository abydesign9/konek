import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { getUserWalletAccount } from "@/lib/ledger/accounts";
import { getBalance } from "@/lib/ledger/balance";
import { IconWallet, IconGlobe, IconChevronRight } from "@/components/icons";
import { getKycStatus } from "@/lib/kyc/kycService";
import WalletBalanceCard from "@/components/WalletBalanceCard";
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


export default async function WalletPage() {

  const userId = await getSessionUserId();

  if (!userId) redirect("/login");


  // Central KYC verification source. Identity is verified via BVN OR NIN — either
  // reaches the transact tier, so the wallet must not demand BVN specifically.
  const kyc = await getKycStatus(userId);

  const walletAllowed = kyc.bvnVerified || kyc.ninVerified || kyc.tier >= 1;



  // BVN gate
  if (!walletAllowed) {

    return (

      <main className="min-h-screen bg-background pb-28">
      <Link href="/wallet/money" className="mx-auto block max-w-lg px-6 py-4 font-semibold text-indigo underline">Receive, exchange and send money</Link>
      <Link href="/wallet/activity" className="mx-auto block max-w-lg px-6 py-4 text-sm font-semibold text-indigo underline">NGN deposits and withdrawals</Link>
      <Link href="/wallet/recovery" className="mx-auto block max-w-lg px-6 py-4 text-sm font-semibold text-indigo underline">Find a bill or eSIM payment</Link>

        <div className="mx-auto max-w-lg">

        <header className="px-5 pb-3 pt-6">

          <h1 className="font-heading text-2xl font-bold text-indigo">
            Wallet
          </h1>

        </header>



        <section className="px-5">

          <div className="rounded-3xl bg-white border border-indigo/10 p-6">


            <div className="text-4xl mb-4">
              🔐
            </div>



            <h2 className="text-xl font-bold text-indigo mb-2">

              Verify BVN to activate your wallet

            </h2>



            <p className="text-sm text-indigo/60 mb-6">

              Your BVN verification is required before
              creating and funding your raviion wallet.

            </p>



            <Link

              href="/kyc/bvn"

              className="block rounded-xl bg-indigo text-white text-center py-3 font-semibold"

            >

              Verify BVN

            </Link>


          </div>


        </section>



        <WalletInsights />

        </div>

      </main>

    );

  }



  // Only verified users reach wallet creation/loading


  const ngnAccountId =
    await getUserWalletAccount(userId, "NGN");


  const ngnBalanceMinor =
    await getBalance(ngnAccountId);



  const { rows: usdAccountRows } =
    await query<{ id: string }>(
      `SELECT la.id
       FROM ledger_accounts la
       WHERE la.owner_type = 'user'
       AND la.owner_id = $1
       AND la.currency = 'USD'
       AND la.kind = 'wallet'`,
      [userId]
    );


  const usdBalanceMinor =
    usdAccountRows[0]
      ? await getBalance(usdAccountRows[0].id)
      : null;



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
      <Link href="/wallet/money" className="mx-auto block max-w-lg px-6 py-4 font-semibold text-indigo underline">Receive, exchange and send money</Link>
      <Link href="/wallet/activity" className="mx-auto block max-w-lg px-6 py-4 text-sm font-semibold text-indigo underline">NGN deposits and withdrawals</Link>
      <Link href="/wallet/recovery" className="mx-auto block max-w-lg px-6 py-4 text-sm font-semibold text-indigo underline">Find a bill or eSIM payment</Link>

      <div className="mx-auto max-w-lg">

      <header className="px-5 pb-3 pt-6">

        <h1 className="font-heading text-2xl font-bold text-indigo">
          Wallet
        </h1>

      </header>




      <WalletBalanceCard balanceMinor={ngnBalanceMinor} />




      <section className="mt-4 px-5">


        <div className="grid grid-cols-2 gap-3">


          <Link

            href="/wallet/dollar-account"

            className="rounded-2xl bg-white raviion-card-shadow px-4 py-3.5 raviion-tile"

          >

            <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo/10">

              <IconGlobe className="h-4.5 w-4.5 text-indigo" />

            </span>


            <p className="text-sm font-semibold text-indigo">
              USD account
            </p>


            <p className="text-xs text-indigo/55">

              {usdBalanceMinor !== null
                ? <BalanceVisibility amount={`$${(usdBalanceMinor / 100).toLocaleString()}`} />
                : "Set up →"}

            </p>


          </Link>





          <Link

            href="/cards"

            className="rounded-2xl bg-white raviion-card-shadow px-4 py-3.5 raviion-tile"

          >

            <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-raviion-green/10">

              <IconWallet className="h-4.5 w-4.5 text-raviion-green" />

            </span>


            <p className="text-sm font-semibold text-indigo">
              Virtual card
            </p>


            <p className="text-xs text-indigo/55">
              Spend online →
            </p>


          </Link>


        </div>


      </section>





      <section className="mt-7 px-5">


        <div className="mb-3 flex items-center justify-between">

          <p className="text-sm font-semibold text-indigo">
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

          <div className="flex flex-col gap-2">


            {recent.map((t) => (

              <Link

                key={t.id}

                href={`/wallet/receipt/${t.id}`}

                className="flex items-center justify-between gap-3 rounded-2xl bg-white raviion-card-shadow px-4 py-3 raviion-tile"

              >

                <div className="min-w-0">

                  <p className="truncate text-sm font-semibold capitalize text-indigo">

                    {t.type.replace(/_/g, " ")}

                  </p>


                  <p className="text-xs text-indigo/55">

                    {new Date(t.created_at).toLocaleDateString()} · {t.status}

                  </p>


                </div>


                <div className="flex shrink-0 items-center gap-2">

                  <p className="text-sm font-semibold text-indigo">

                    {t.currency === "USD" ? "$" : "₦"}

                    {(Number(t.amount_minor) / 100).toLocaleString()}

                  </p>


                  <IconChevronRight className="h-4 w-4 text-indigo/30" />

                </div>


              </Link>

            ))}


          </div>

        )}


      </section>



      <WalletInsights />

      </div>

    </main>

  );

}
