import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import {
  formatDateTime,
  formatMoney,
  isCredit,
  txnTypeLabel,
  TXN_STATUS_CLASS,
  TXN_STATUS_LABEL,
} from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";

interface TxnRow {
  id: string;
  type: string;
  status: string;
  currency: string;
  amount_minor: string;
  recipient: { phone?: string; network?: string } | null;
  created_at: string;
}

const CURRENCIES = ["NGN", "USD", "GBP", "EUR"] as const;
type CurrencyFilter = (typeof CURRENCIES)[number];

function recipientLine(t: TxnRow): string | null {
  if (!t.recipient) return null;
  const bits = [t.recipient.network, t.recipient.phone].filter(Boolean);
  return bits.length ? bits.join(" · ") : null;
}

export default async function HistoryPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ currency?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const userId = await getSessionUserId();
  if (!userId) redirect("/login");

  if (searchParams.currency !== undefined && !CURRENCIES.includes(searchParams.currency as CurrencyFilter)) {
    return <main><PageHeader title="Unsupported currency" backHref="/wallet/history" /></main>;
  }
  const currency: CurrencyFilter = CURRENCIES.includes(searchParams.currency as CurrencyFilter)
    ? (searchParams.currency as CurrencyFilter)
    : "NGN";

  const { rows } = await query<TxnRow>(
    `SELECT id, type, status, currency, amount_minor, recipient, created_at
     FROM transactions
     WHERE user_id = $1 AND recipient->>'businessAccountId' IS NULL AND currency = $2
     ORDER BY created_at DESC
     LIMIT 100`,
    [userId, currency]
  );

  return (
    <main className="min-h-screen bg-background">
      <PageHeader
        title="Transaction history"
        backHref="/home"
      />

      <div className="max-w-lg mx-auto px-4 pb-28 pt-4">
        {/* Currency filter */}
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 raviion-card-shadow">
          {CURRENCIES.map((c) => (
            <Link
              key={c}
              href={`/wallet/history?currency=${c}`}
              aria-current={currency === c ? "page" : undefined}
              className={`grid min-h-11 place-items-center rounded-xl px-4 py-2 text-sm font-semibold ${
                currency === c ? "bg-indigo text-white" : "bg-indigo/10 text-indigo/70"
              }`}
            >
              {c}
            </Link>
          ))}
        </div>

        <details className="rv-panel mb-4">
          <summary className="cursor-pointer py-3 font-semibold">Download {currency} records</summary>
          <form action="/api/wallet/statement" method="get" className="space-y-3">
            <input type="hidden" name="currency" value={currency}/>
            <p className="text-sm">Dates include the full day in UTC. Leave both blank for all dates.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label>From<input className="block w-full min-w-0 rounded-xl border p-2" name="from" type="date"/></label>
              <label>To<input className="block w-full min-w-0 rounded-xl border p-2" name="to" type="date"/></label>
            </div>
            <p className="text-sm">Statements show posted movements, including holds and releases. Activity also includes pending and failed attempts.</p>
            <button className="min-h-11 w-full rounded-xl bg-indigo px-3 text-white" name="view" value="posted">Wallet statement (CSV)</button>
            <button className="min-h-11 w-full underline" name="view" value="activity">Transaction activity (CSV)</button>
          </form>
        </details>

        {rows.length === 0 ? (
          <div className="rounded-2xl bg-white border border-indigo/10 p-8 text-center">
            <p className="font-heading font-semibold text-indigo mb-1">No transactions yet</p>
            <p className="text-sm text-indigo/60">
              Your {currency} transactions will show up here once you start using raviion.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-indigo/10 overflow-hidden rounded-2xl bg-white raviion-card-shadow">
            {rows.map((t) => {
              const credit = isCredit(t.type);
              const sub = recipientLine(t);
              return (
                <li key={t.id}>
                  <Link
                    href={`/wallet/receipt/${t.id}`}
                    className="flex items-center justify-between px-3 py-4 hover:bg-indigo/5"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold text-indigo">{txnTypeLabel(t.type)}</p>
                      <p className="text-xs text-indigo/50 truncate">
                        {sub ? `${sub} · ` : ""}
                        {formatDateTime(t.created_at)}
                      </p>
                    </div>
                    <div className="ml-2 max-w-[48%] break-words text-right">
                      <p className={`font-semibold ${credit ? "text-raviion-green" : "text-indigo"}`}>
                        {credit ? "+" : "−"}
                        {formatMoney(t.amount_minor, t.currency)}
                      </p>
                      <span
                        className={`inline-block mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          TXN_STATUS_CLASS[t.status] ?? "bg-indigo/10 text-indigo"
                        }`}
                      >
                        {TXN_STATUS_LABEL[t.status] ?? t.status}
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
