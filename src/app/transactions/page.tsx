import { formatMoney, formatDateTime, txnTypeLabel, isCredit, TXN_STATUS_CLASS, TXN_STATUS_LABEL } from "@/lib/format";
import { IconHistory } from "@/components/icons";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { PageHeader } from "@/components/PageHeader";

interface Transaction {
  id: string;
  type: string;
  status: string;
  amount_minor: string;
  currency: string;
  created_at: string;
}


const filters = ["All", "Completed", "Money In", "Money Out", "Bills"] as const;
const bills = new Set(["airtime", "data", "cable", "electricity", "exam_pin", "betting", "gift_card", "intl_topup", "intl_data", "esim", "esim_topup", "router_mifi"]);

export default async function TransactionsPage({searchParams}: {searchParams: {filter?: string}}) {

  const userId = await getSessionUserId();

  if (!userId) redirect("/login");


  const { rows } = await query<Transaction>(
    `SELECT id, type, status, amount_minor, currency, created_at
     FROM transactions
     WHERE user_id = $1
     ORDER BY updated_at DESC, id DESC
     LIMIT 50`,
    [userId]
  );


  const active = filters.find(name => name === searchParams.filter) ?? "All";
  const visible = rows.filter(({type,status}) => {
    if (active === "Completed") return status === "delivered";
    if (active === "Bills") return bills.has(type);
    if (active === "Money In") return isCredit(type);
    if (active === "Money Out") return !isCredit(type);
    return true;
  });
  return (
    <main className="min-h-screen bg-background pb-28">
      <PageHeader title="Transactions" backHref="/wallet" />
      <div className="mx-auto max-w-lg px-4 py-4">
        <nav aria-label="Filter transactions" className="grid grid-cols-3 sm:grid-cols-5 rounded-2xl bg-white p-1 raviion-card-shadow">
          {filters.map(name => (
            <Link key={name} href={name === "All" ? "/transactions" : "/transactions?filter="+encodeURIComponent(name)}
              aria-current={active === name ? "page" : undefined}
              className={`grid min-h-11 place-items-center rounded-xl text-center text-xs font-semibold ${active === name ? "bg-indigo text-white" : "text-indigo/70"}`}>
              {name}
            </Link>
          ))}
        </nav>
        <p className="mb-3 mt-5 text-xs font-medium text-indigo/70">Showing {visible.length} of your latest {rows.length} transactions</p>
        {visible.length === 0 ? (
          <div className="rounded-2xl bg-white px-4 py-9 text-center">
            <IconHistory className="mx-auto mb-3 h-8 w-8 text-indigo/60" />
            <p className="font-semibold text-indigo">{rows.length ? "No matching transactions" : "No transactions yet"}</p>
            {rows.length > 0 && <Link className="mt-2 inline-block py-3 text-sm font-semibold text-indigo underline" href="/transactions">Show all transactions</Link>}
          </div>
        ) : (
          <ul className="divide-y divide-indigo/10 overflow-hidden rounded-2xl bg-white raviion-card-shadow">
            {visible.map(txn => (
              <li key={txn.id}>
                <Link href={`/wallet/receipt/${txn.id}`} className="raviion-tile flex items-center justify-between gap-2 px-3 py-4">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-indigo">{txnTypeLabel(txn.type)}</p>
                    <p className="mt-1 text-xs text-indigo/70">{formatDateTime(txn.created_at)}</p>
                  </div>
                  <div className="max-w-[48%] text-right">
                    <p className="break-all text-sm font-bold text-indigo">{formatMoney(txn.amount_minor, txn.currency)}</p>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${TXN_STATUS_CLASS[txn.status] ?? "bg-indigo/5 text-indigo"}`}>
                      {TXN_STATUS_LABEL[txn.status] ?? txn.status}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
