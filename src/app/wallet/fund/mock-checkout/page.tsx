import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { NgnQuote } from "@/components/NgnCards";
import { notFound } from "next/navigation";
import { mocksEnabled } from "@/lib/security/mockGuard";
import MockCheckoutClient from "./MockCheckoutClient";

// Local-development stand-in for Paystack's hosted checkout. Like the mock API
// routes it self-completes a payment, so it must not exist in production unless
// mocks are explicitly enabled — otherwise it 404s.
export default async function MockCheckoutPage({searchParams: searchParamsPromise}:{searchParams: Promise<{reference?:string}>}) {
  const searchParams = await searchParamsPromise;
  if (!mocksEnabled()) notFound();
  const owner=await getSessionUserId();
  if (!owner) notFound();
  const row=(await query(`SELECT i.amount_minor FROM ngn_funding_intents i JOIN transactions t ON t.id=i.txn_id
    WHERE i.user_id=$1 AND t.user_id=$1 AND i.txn_id::text=$2 AND t.amount_minor=i.amount_minor
    AND i.state='ready' AND t.status='pending_vendor' AND t.type='fund_wallet' AND t.currency='NGN'
    AND t.recipient->>'businessAccountId' IS NULL`,[owner,searchParams.reference])).rows[0];
  if (!row) notFound();
  return <><div className="mx-auto max-w-xs pt-8"><NgnQuote amount={Number(row.amount_minor)}/></div><MockCheckoutClient /></>;
}
