import { requireProgramme } from "@/lib/security/programmes";
import { query, withTransaction } from "@/lib/db";
import { IdempotencyConflictError, withIdempotency } from "@/lib/idempotency";
import { postJournal } from "@/lib/ledger/postJournal";
import { getOrCreateAccount, getUserWalletAccount } from "@/lib/ledger/accounts";
import { getBalance } from "@/lib/ledger/balance";
import { isWalletInsufficientError } from "@/lib/ledger/reservations";
import { getFxRateConfig, quoteMinor } from "@/lib/fx";
import { logAudit } from "@/lib/audit";
import { sendNotification } from "@/lib/notifications/send";

export class InsufficientUsdBalanceError extends Error {
  constructor() {
    super("Your USD balance is too low for this conversion");
    this.name = "InsufficientUsdBalanceError";
  }
}

// Converts USD wallet -> NGN wallet at the user rate (mid-market minus the FX
// spread). One journal, two currency legs — each balances within its own
// currency (per-currency balancing is enforced by assertBalanced and the DB
// trigger). The spread is raviion's margin, held as the USD it acquires.
export async function convertUsdToNgn(
  userId: string,
  usdMinor: number,
  idempotencyKey: string
): Promise<{ txnId: string; usdMinor: number; ngnMinor: number; rate: number }> {
  requireProgramme();
  if (!Number.isSafeInteger(usdMinor) || usdMinor <= 0) {
    throw new Error("usdMinor must be a positive integer");
  }

  const prior=(await query("SELECT id,type,status,amount_minor,currency,recipient,journal_id FROM transactions WHERE user_id=$1 AND idempotency_key=$2",[userId,idempotencyKey])).rows[0];
  if (prior) {
    if (prior.type!=="fx_convert" || prior.currency!=="USD" || Number(prior.amount_minor)!==usdMinor ||
        prior.status!=="delivered" || !prior.journal_id || !Number.isSafeInteger(prior.recipient?.ngnMinor))
      throw new IdempotencyConflictError(idempotencyKey);
    return {txnId:prior.id,usdMinor,ngnMinor:prior.recipient.ngnMinor,rate:prior.recipient.rate};
  }
  return withIdempotency(
    `fx_convert:${userId}:${idempotencyKey}`,
    { userId, usdMinor },
    async () => {
      const usdWallet = await getUserWalletAccount(userId, "USD");
      const usdBalance = await getBalance(usdWallet);
      if (usdBalance < usdMinor) throw new InsufficientUsdBalanceError();

      const { ngnPerUsd, usdNgnSpreadPct } = await getFxRateConfig();
      const ngnMinor = quoteMinor(usdMinor, ngnPerUsd, usdNgnSpreadPct);
      if (ngnMinor <= 0) throw new Error("Invalid FX quote");
      const ngnWallet = await getUserWalletAccount(userId, "NGN");
      const usdReserve = await getOrCreateAccount("platform", null, "USD", "reserve");
      const ngnReserve = await getOrCreateAccount("platform", null, "NGN", "reserve");

      // Atomic: the transaction + journal are one unit, so if the USD wallet
      // non-negative trigger fires on a concurrent-convert race, the whole thing
      // rolls back rather than leaving an orphan 'delivered' transaction with no
      // journal. The trigger error is mapped back to a clean insufficient-balance.
      let txnId: string;
      try {
        ({ txnId } = await withTransaction(async (client) => {
          const res = await client.query(
            `INSERT INTO transactions (user_id, idempotency_key, type, status, currency, amount_minor, recipient)
             VALUES ($1, $2, 'fx_convert', 'delivered', 'USD', $3, $4) RETURNING id`,
            [userId, idempotencyKey, usdMinor, JSON.stringify({ ngnMinor, rate: ngnPerUsd, spread: usdNgnSpreadPct, execution: "internal_balance_conversion" })]
          );
          const id = (res.rows[0] as { id: string }).id;
          const posted = await postJournal(
            {
              txnId: id,
              journalType: "adjustment",
              description: "Internal USD → NGN balance conversion",
              entries: [
                // USD leg (nets to 0 in USD)
                { accountId: usdWallet, amountMinor: -usdMinor, currency: "USD" },
                { accountId: usdReserve, amountMinor: usdMinor, currency: "USD" },
                // NGN leg (nets to 0 in NGN)
                { accountId: ngnReserve, amountMinor: -ngnMinor, currency: "NGN" },
                { accountId: ngnWallet, amountMinor: ngnMinor, currency: "NGN" },
              ],
            },
            client as never
          );
          await client.query(`UPDATE transactions SET journal_id = $2 WHERE id = $1`, [id, posted.journalId]);
          await client.query(
            `INSERT INTO transaction_events (txn_id, from_status, to_status, detail) VALUES ($1, NULL, 'delivered', $2)`,
            [id, JSON.stringify({ journalId: posted.journalId, usdMinor, ngnMinor })]
          );
          return { txnId: id, journalId: posted.journalId };
        }));
      } catch (err) {
        if (isWalletInsufficientError(err)) throw new InsufficientUsdBalanceError();
        throw err;
      }

      await logAudit(userId, "internal_fx_conversion", "transaction", txnId, { usdMinor, ngnMinor }).catch(() => {});
      await sendNotification(
        userId,
        "push",
        "txn_receipt",
        "Converted to naira",
        `$${(usdMinor / 100).toLocaleString()} converted to ₦${(ngnMinor / 100).toLocaleString()}.`
      ).catch(() => {});

      return { txnId, usdMinor, ngnMinor, rate: ngnPerUsd };
    }
  );
}
