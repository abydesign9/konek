import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";

export default async function FundSuccessPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ reference?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const userId = await getSessionUserId();
  if (!userId) redirect("/login");

  const reference = searchParams.reference;
  const { rows } = reference
    ? await query<{ status: string; amount_minor: string; currency: string }>(
        `SELECT status, amount_minor, currency FROM transactions WHERE id::text = $1 AND user_id = $2 AND type='fund_wallet' AND currency='NGN' AND recipient->>'businessAccountId' IS NULL`,
        [reference, userId]
      )
    : { rows: [] };
  const txn = rows[0];

  const statusCopy: Record<string, string> = {
    delivered: "Money added",
    pending_vendor: "Still processing…",
    initiated: "Still processing…",
    failed: "Payment did not complete",
  };

  return (
    <main className="min-h-screen bg-background px-6 py-8 flex flex-col items-center justify-center text-center">
      <h1 className="font-heading text-xl font-bold text-indigo mb-2">
        {txn ? statusCopy[txn.status] ?? txn.status : "Transaction not found"}
      </h1>
      {txn&&<p className="mb-3 max-w-md break-all text-sm text-text-secondary">Reference {reference}</p>}
      {txn && ["initiated","pending_vendor"].includes(txn.status) && <p className="mb-5 max-w-sm">Confirmation is pending. Check activity before starting another payment.</p>}
      {txn && (
        <p className="text-indigo/70 mb-8">
          ₦{(Number(txn.amount_minor) / 100).toLocaleString()} {txn.currency}
        </p>
      )}
      <div className="flex flex-col sm:flex-row gap-3">
        <Link className="py-3 underline" href="/wallet/activity">Check NGN activity</Link>
        <Link href="/home" className="rounded-xl bg-indigo text-white font-semibold px-6 py-3">
          Back to home
        </Link>
        {reference && txn && (
          <Link
            href={`/wallet/receipt/${reference}`}
            className="rounded-xl border border-indigo/20 bg-white text-indigo font-semibold px-6 py-3"
          >
            View receipt
          </Link>
        )}
      </div>
    </main>
  );
}
