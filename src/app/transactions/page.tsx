import {FeaturePreview} from "@/components/ComingSoon";
import { formatMoney, formatDateTime, txnTypeLabel, isCredit, TXN_STATUS_CLASS, TXN_STATUS_LABEL } from "@/lib/format";
import {V7Icon} from "@/components/V7Icon";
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


const filters = ["All", "Money", "Mobile", "Bills", "Completed", "Money In", "Money Out"] as const;
const bills = new Set(["airtime", "data", "cable", "electricity", "exam_pin", "betting", "gift_card", "intl_topup", "intl_data", "esim", "esim_topup", "router_mifi"]);

export default async function TransactionsPage({searchParams: searchParamsPromise}: {searchParams: Promise<{filter?: string; q?: string}>}) {
  const searchParams = await searchParamsPromise;

  const userId = await getSessionUserId();

  if (!userId) redirect("/login");


  const { rows } = await query<Transaction>(
    `SELECT id, type, status, amount_minor, currency, created_at
     FROM transactions
     WHERE user_id = $1 AND recipient->>'businessAccountId' IS NULL
     ORDER BY updated_at DESC, id DESC
     LIMIT 50`,
    [userId]
  );


  const mobile = new Set(["airtime","data","intl_topup","intl_data","esim","esim_topup","router_mifi"]);
  const active = filters.find(name => name === searchParams.filter) ?? "All";
  const q = typeof searchParams.q === "string" ? searchParams.q.trim().slice(0, 100) : "";
  const terms = q.toLowerCase().replace(/,/g, "").replace(/₦/g, "");
  const threshold = terms.match(/(?:^|\s)(over|above|under|below)\s+(\d+(?:\.\d{1,2})?)$/);
  const words = terms.slice(0, threshold?.index ?? terms.length).trim().split(/\s+/);
  const visible = rows.filter(({type,status,id,currency,amount_minor}) => {
    const value = Number(amount_minor) / 100;
    if (threshold && (["over","above"].includes(threshold[1]) ? value <= Number(threshold[2]) : value >= Number(threshold[2]))) return false;
    const haystack = [type,txnTypeLabel(type),status,TXN_STATUS_LABEL[status],id,currency,value,bills.has(type)?"bills":""].join(" ").toLowerCase();
    if (!words.every(word => haystack.includes(word))) return false;
    if (active === "Completed") return status === "delivered";
    if (active === "Money") return !bills.has(type);
    if (active === "Mobile") return mobile.has(type);
    if (active === "Bills") return bills.has(type) && !mobile.has(type);
    if (active === "Money In") return isCredit(type);
    if (active === "Money Out") return !isCredit(type);
    return true;
  });
  return (
    <main className="min-h-screen bg-background pb-28">
      <PageHeader title="Activity" backHref="/wallet" />
      <div className="mx-auto max-w-lg px-4 py-4">
        <form className="mb-4 flex flex-row-reverse items-center rounded-xl border bg-white px-2" action="/transactions" method="get">
          <input type="hidden" name="filter" value={active}/>
          <input key={q} aria-label="Search transactions" type="search" name="q" defaultValue={q} maxLength={100}
            className="min-h-11 min-w-0 flex-1 bg-transparent px-2 text-sm" placeholder="Try amount or bills over 10,000"/>
          <button aria-label="Search" className="p-2"><V7Icon name="search"/></button>
        </form>
        {q && <Link className="mb-2 inline-block text-sm font-semibold" href={"/transactions?filter="+encodeURIComponent(active)}>Clear search</Link>}
        <nav aria-label="Filter transactions" className="v7-filter">
          {filters.slice(0,4).map(name => (
            <Link key={name} href={"/transactions?filter="+encodeURIComponent(name)+(q ? "&q="+encodeURIComponent(q) : "")}
              aria-current={active === name ? "page" : undefined}
              className={`grid min-h-11 place-items-center rounded-xl text-center text-xs font-semibold ${active === name ? "bg-indigo text-white" : "text-indigo/70"}`}>
              {name}
            </Link>
          ))}
        </nav>
        <div className="v7-between mt-4 mb-3"><h2 className="text-lg">{visible.length} {visible.length===1?"result":"results"}{rows.length===50?" · Latest 50 transactions":""}</h2>
          <details className="relative text-xs"><summary className="cursor-pointer p-2">{filters.slice(4).includes(active)?active:"Filters"}</summary>
            <div className="rv-panel absolute right-0 z-10 w-36">{filters.slice(4).map(name=><Link className="block py-2" href={"/transactions?filter="+encodeURIComponent(name)+"&q="+encodeURIComponent(q)} key={name}>{name}</Link>)}</div>
          </details>
        </div>
        {visible.length === 0 ? (
          <div className="rounded-2xl bg-white px-4 py-9 text-center">
            <IconHistory className="mx-auto mb-3 h-8 w-8 text-indigo/60" />
            <p className="font-semibold text-indigo">{rows.length ? "No matching transactions" : "No transactions yet"}</p>
            {!rows.length&&<FeaturePreview kind="receipt" soon={false}/>}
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
        <Link href="/wallet/recovery" className="v7-custom">Find a missing payment</Link>
      </div>
    </main>
  );
}
