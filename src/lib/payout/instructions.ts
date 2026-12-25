import { decryptPii } from "@/lib/crypto/pii";
export class WithdrawalConflict extends Error {}
import {reviewAllows} from "@/lib/business/productReview";
import { financialAccess } from "@/lib/business/financialAccess";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { query, withTransaction } from "@/lib/db";
import { IdempotencyConflictError } from "@/lib/idempotency";
import { getOrCreateAccount, getPlatformAccount } from "@/lib/ledger/accounts";
import { postJournal } from "@/lib/ledger/postJournal";
import { releaseReservation, settleReservation } from "@/lib/ledger/reservations";
import { sendExternalAlert } from "@/lib/alerts/externalAlert";
import { sendNotification } from "@/lib/notifications/send";
import { notifyIfLowBalance } from "@/lib/business/businessAlerts";
import { getPayoutProvider, type PayoutLookup, type PayoutResult } from "./provider";

type Client = Pick<Pool, "query">;
type Kind = PayoutLookup["kind"];
type Status = "pending" | "failed" | "delivered" | "returned" | "reversed";
type Request = {
  kind: Kind;
  ownerId: string;
  actorId: string;
  destinationId: string;
  amountMinor: number;
  requestKey: string;
};
type Attempt = {
  reference: string;
  kind: Kind;
  owner_id: string;
  actor_id: string;
  destination_id: string;
  amount_minor: string;
  currency: string;
  provider: string;
  provider_ref: string | null;
  wallet_id: string;
  reserve_id: string;
  state: "submitted" | "pending" | "unknown" | "paid" | "rejected";
};

export async function existingPayout(input: Request) {
  // These original tables also cover instructions created before migration 0057.
  const sql = input.kind === "withdrawal"
    ? `SELECT id, type, status, amount_minor, currency, recipient->>'bankAccountId' AS destination
         FROM transactions WHERE user_id=$1 AND idempotency_key=$2`
    : `SELECT id, 'business' AS type, status, amount_minor, currency, vendor_id AS destination
         FROM business_vendor_transfers WHERE business_account_id=$1 AND idempotency_key=$2`;
  const { rows } = await query(sql, [input.ownerId, input.requestKey]);
  const row = rows[0];
  if (!row) return null;
  if (row.type !== input.kind || row.destination !== input.destinationId ||
      Number(row.amount_minor) !== input.amountMinor || row.currency !== "NGN") {
    throw new IdempotencyConflictError(input.requestKey);
  }
  const status: Status = row.status === "returned" || row.status === "reversed" ? row.status : row.status === "failed" ? "failed"
    : ["delivered", "refunded"].includes(row.status) ? "delivered" : "pending";
  return { reference: row.id as string, status };
}

interface Destination {
  bankCode: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  accountNumberLast4: string;
}

export async function submitPayout(input: Request, destination: Destination, wallet: string) {
  const provider = getPayoutProvider();
  const reserve = await getPlatformAccount("NGN", "reserve");
  const reference = randomUUID();
  const personal = input.kind === "withdrawal";
  const created = await withTransaction(async client => {
    const access = await client.query(`SELECT p.payout_hold_until>now() AS held,
      identity_tier(u)>=1 AS verified
      FROM users u LEFT JOIN personal_access p ON u.id=p.user_id WHERE u.id=$1 FOR UPDATE OF u`,[input.actorId]);
    if (access.rows[0]?.held || !access.rows[0]?.verified) throw new Error("Payout restricted");
    if (personal) {
      if (input.ownerId!==input.actorId) throw new WithdrawalConflict("Owner mismatch");
      const proof=(await client.query(`SELECT b.* FROM ngn_owned_banks b JOIN ledger_accounts a ON a.owner_id=b.user_id
        WHERE b.id=$1 AND b.user_id=$2 AND b.provider=$3 AND a.id=$4 AND a.owner_type='user'
        AND a.kind='wallet' AND a.currency='NGN' FOR UPDATE`,[input.destinationId,input.ownerId,provider.id,wallet])).rows[0];
      if (!proof || proof.bank_code!==destination.bankCode || proof.bank_name!==destination.bankName ||
          proof.account_name!==destination.accountName || proof.account_number_last4!==destination.accountNumberLast4 ||
          decryptPii(proof.account_number_encrypted,"bank_account:"+input.ownerId)!==destination.accountNumber)
        throw new WithdrawalConflict("Verify your bank account again.");
      const open=await client.query(`SELECT 1 FROM payout_attempts WHERE kind='withdrawal' AND owner_id=$1
        AND destination_id=$2 AND state IN ('submitted','pending','unknown') AND request_key<>$3`,
        [input.ownerId,input.destinationId,input.requestKey]);
      if (open.rowCount) throw new WithdrawalConflict("A withdrawal to this account is processing. Check wallet activity.");
    } else {
      await financialAccess(input.ownerId,input.actorId,"pay",client);
      if (!await reviewAllows(input.ownerId,"vendor_payments",client)) throw new Error("Product review required");
    }
    const result = personal
      ? await client.query(
          `INSERT INTO transactions (id,user_id,idempotency_key,type,status,currency,amount_minor,recipient,vendor)
           VALUES ($1,$2,$3,'withdrawal','pending_vendor','NGN',$4,$5,$6)
           ON CONFLICT (user_id,idempotency_key) DO NOTHING RETURNING id`,
          [reference, input.ownerId, input.requestKey, input.amountMinor, {
            bankAccountId: input.destinationId, bankCode: destination.bankCode,
            bankName: destination.bankName, accountName: destination.accountName,
            accountNumberLast4: destination.accountNumberLast4,
          }, provider.id])
      : await client.query(
          `INSERT INTO business_vendor_transfers
             (id,business_account_id,vendor_id,initiated_by,idempotency_key,amount_minor,currency,status)
           VALUES ($1,$2,$3,$4,$5,$6,'NGN','pending_vendor')
           ON CONFLICT (business_account_id,idempotency_key) DO NOTHING RETURNING id`,
          [reference, input.ownerId, input.destinationId, input.actorId, input.requestKey, input.amountMinor]);
    if (!result.rowCount) return false;
    const { journalId } = await postJournal({
      txnId: personal ? reference : undefined,
      journalType: "reservation",
      description: "Payout reservation " + reference,
      entries: [
        { accountId: wallet, amountMinor: -input.amountMinor, currency: "NGN" },
        { accountId: reserve, amountMinor: input.amountMinor, currency: "NGN" },
      ],
    }, client);
    if (personal) {
      await client.query(
        `INSERT INTO reservations (txn_id,user_id,wallet_account_id,reserve_account_id,amount_minor,currency,reservation_journal_id)
         VALUES ($1,$2,$3,$4,$5,'NGN',$6)`,
        [reference, input.ownerId, wallet, reserve, input.amountMinor, journalId]);
      await client.query(
        `INSERT INTO transaction_events (txn_id,from_status,to_status,detail)
         VALUES ($1,'initiated','pending_vendor',$2)`, [reference, { vendor: provider.id }]);
    }
    await client.query(
      `INSERT INTO payout_attempts
         (reference,kind,owner_id,actor_id,request_key,destination_id,provider,amount_minor,currency,wallet_id,reserve_id,hold_id,state)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'NGN',$9,$10,$11,'submitted')`,
      [reference, input.kind, input.ownerId, input.actorId, input.requestKey, input.destinationId,
        provider.id, input.amountMinor, wallet, reserve, journalId]);
    return true;
  });
  if (!created) {
    const replay = await existingPayout(input);
    if (!replay) throw new Error("Missing original payout");
    return replay;
  }

  // Only the winning insert may submit. A crash from here onward requires lookup.
  let result: PayoutResult | null = null;
  try {
    result = await provider.sendPayout({
      reference, bankCode: destination.bankCode, accountNumber: destination.accountNumber,
      accountName: destination.accountName, amountMinor: input.amountMinor, currency: "NGN",
    });
  } catch {
    // An exception cannot establish rejection.
  }
  return { reference, status: await resolvePayout(reference, result).catch(() => "pending" as const) };
}

async function finishBusiness(client: Client, row: Attempt, result: PayoutResult, target: string) {
  const paid = result.status === "paid";
  const amount = Number(row.amount_minor);
  const claim = await client.query(
    `UPDATE business_vendor_transfers SET status=$2, vendor_ref=$3, failure_reason=$4, updated_at=now()
      WHERE id=$1 AND business_account_id=$5 AND status='pending_vendor'
        AND vendor_id=$6 AND currency=$7 AND amount_minor=$8 RETURNING id`,
    [row.reference, paid ? "delivered" : "failed", result.vendorRef, paid ? null : "declined",
      row.owner_id, row.destination_id, row.currency, amount]);
  if (!claim.rowCount) throw new Error("Vendor transfer does not match its hold");
  await postJournal({
    journalType: paid ? "settlement" : "release",
    description: "Vendor transfer " + row.reference,
    entries: [
      { accountId: row.reserve_id, amountMinor: -amount, currency: row.currency },
      { accountId: target, amountMinor: amount, currency: row.currency },
    ],
  }, client);
  if (paid) {
    await client.query(
      `INSERT INTO business_wallet_events (business_account_id,actor_user_id,kind,amount_minor,currency,description,ref)
       SELECT $1,$2,'vendor_transfer',$3,$4,'Sent to ' || account_name || ' (' || bank_name || ' ••••' || account_number_last4 || ')',$5
       FROM business_vendors WHERE id=$6 AND business_account_id=$1`,
      [row.owner_id, row.actor_id, amount, row.currency, { vendorId: row.destination_id, transferId: row.reference }, row.destination_id]);
  }
}

async function resolvePayout(reference: string, result: PayoutResult | null): Promise<Status> {
  const outcome = await withTransaction(async client => {
    const { rows } = await client.query<Attempt>("SELECT * FROM payout_attempts WHERE reference=$1 FOR UPDATE", [reference]);
    const row = rows[0];
    if (row.state === "paid" || row.state === "rejected") {
      return { status: row.state === "paid" ? "delivered" as const : "failed" as const };
    }
    const valid = result && typeof result.vendorRef === "string" && result.vendorRef.trim() &&
      (!row.provider_ref || row.provider_ref === result.vendorRef);
    if (!valid || !result || !["paid", "failed"].includes(result.status)) {
      const accepted = valid && result?.status === "pending";
      const ref = accepted ? result.vendorRef : null;
      await client.query(
        `UPDATE payout_attempts SET state=$2, provider_ref=COALESCE(provider_ref,$3), checked_at=now()
          WHERE reference=$1`, [reference, accepted ? "pending" : "unknown", ref]);
      if (ref && row.kind === "withdrawal") {
        await client.query("UPDATE transactions SET vendor_ref=$2 WHERE id=$1", [reference, ref]);
      } else if (ref) {
        await client.query("UPDATE business_vendor_transfers SET vendor_ref=$2 WHERE id=$1", [reference, ref]);
      }
      return { status: "pending" as const };
    }
    const paid = result.status === "paid";
    if (row.kind === "withdrawal") {
      const matched = await client.query(
        `SELECT 1 FROM reservations r JOIN transactions t ON t.id=r.txn_id
          WHERE t.id=$1 AND t.user_id=$2 AND t.type='withdrawal' AND t.vendor=$3 AND t.status='pending_vendor'
            AND t.recipient->>'bankAccountId'=$4 AND t.currency=$5 AND t.amount_minor=$6
            AND r.user_id=t.user_id AND r.currency=t.currency AND r.amount_minor=t.amount_minor
            AND r.wallet_account_id=$7 AND r.reserve_account_id=$8 FOR UPDATE OF r`,
        [reference,row.owner_id,row.provider,row.destination_id,row.currency,row.amount_minor,row.wallet_id,row.reserve_id]);
      if (!matched.rowCount) throw new Error("Withdrawal does not match its hold");
      const claimed = paid
        ? (await settleReservation(reference, { vendorRef: result.vendorRef }, client)).settled
        : (await releaseReservation(reference, { reason: "payout_declined", vendorRef: result.vendorRef }, client)).released;
      if (!claimed) throw new Error("Payout hold unavailable");
    } else {
      await finishBusiness(client, row, result, paid ? await getOrCreateAccount("platform", null, "NGN", "float", client) : row.wallet_id);
    }
    await client.query("UPDATE payout_attempts SET state=$2, provider_ref=$3, checked_at=now() WHERE reference=$1",
      [reference, paid ? "paid" : "rejected", result.vendorRef]);
    const action = row.kind === "withdrawal" ? "withdrawal" : "vendor_transfer";
    await client.query(
      "INSERT INTO audit_log (actor,action,entity,entity_id,detail) VALUES ($1,$2,$3,$4,$5)",
      [row.actor_id, action + (paid ? "_paid" : "_rejected"), row.kind === "withdrawal" ? "transaction" : "business_vendor_transfer",
        reference, { amountMinor: Number(row.amount_minor), provider: row.provider, ownerId: row.owner_id }]);
    return { status: paid ? "delivered" as const : "failed" as const, row };
  });
  if (outcome.status === "delivered" && outcome.row) {
    const row = outcome.row;
    if (row.kind === "business") await notifyIfLowBalance(row.owner_id, row.currency).catch(() => {});
    else await sendNotification(row.owner_id, "push", "txn_receipt", "Withdrawal sent",
      "₦" + (Number(row.amount_minor) / 100).toLocaleString() + " is on its way to your bank account.").catch(() => {});
  }
  return outcome.status;
}

export async function recoverPayouts() {
  const { rows } = await query<Attempt>(
    `SELECT * FROM payout_attempts WHERE state IN ('submitted','pending','unknown')
       AND checked_at < now() - interval '5 minutes' ORDER BY checked_at LIMIT 100`);
  for (const row of rows) {
    try {
      const provider = getPayoutProvider();
      const answer = provider.id === row.provider ? await provider.lookupPayout?.(row.reference) : null;
      const matches = answer && answer.reference === row.reference && answer.provider === row.provider &&
        answer.ownerId === row.owner_id && answer.kind === row.kind && answer.destinationId === row.destination_id &&
        answer.amountMinor === Number(row.amount_minor) && answer.currency === row.currency;
      if (await resolvePayout(row.reference, matches ? answer : null) !== "pending") continue;
    } catch {
      // Keep the hold when lookup or posting fails. Rotate through the queue.
      await query("UPDATE payout_attempts SET checked_at=now() WHERE reference=$1", [row.reference]);
    }
    const changed = await query(
      `UPDATE payout_attempts SET escalated_at=now()
        WHERE reference=$1 AND escalated_at IS NULL AND state IN ('submitted','pending','unknown') RETURNING reference`,
      [row.reference]);
    if (changed.rowCount) await sendExternalAlert("provider_outage", "Payout needs reconciliation", { reference: row.reference }).catch(() => {});
  }
  return rows.length;
}
