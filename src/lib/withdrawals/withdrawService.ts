import { requireProgramme } from "@/lib/security/programmes";
import { query } from "@/lib/db";
import { existingPayout, submitPayout } from "@/lib/payout/instructions";
import { getUserWalletAccount } from "@/lib/ledger/accounts";
import {
  InsufficientBalanceError,
  isWalletInsufficientError,
} from "@/lib/ledger/reservations";
import { checkVelocityLimits } from "@/lib/limits/checkLimits";
import { decryptPii, type EncryptedEnvelope } from "@/lib/crypto/pii";

const CURRENCY = "NGN";

function bankAccountAad(userId: string): string {
  return `bank_account:${userId}`;
}

export class BankAccountNotFoundError extends Error {
  constructor() {
    super("Bank account not found");
    this.name = "BankAccountNotFoundError";
  }
}

export interface WithdrawInput {
  userId: string;
  idempotencyKey: string;
  bankAccountId: string;
  amountMinor: number; // NGN kobo
}

export interface WithdrawResult {
  txnId: string;
  status: "delivered" | "pending" | "failed" | "returned" | "reversed";
}

// Withdraw the user's OWN wallet funds to their OWN linked bank account. Money
// out only — never a transfer to another person. Reuses the reserve/settle/
// release ledger path: funds are held the instant the request is accepted, then
// settled when the payout provider confirms, or released back on failure.
export async function requestWithdrawal(input: WithdrawInput): Promise<WithdrawResult> {
  requireProgramme();
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new InsufficientBalanceError();
  const request = {
    kind: "withdrawal" as const, ownerId: input.userId, actorId: input.userId,
    destinationId: input.bankAccountId, amountMinor: input.amountMinor, requestKey: input.idempotencyKey,
  };
  const previous = await existingPayout(request);
  if (previous) return { txnId: previous.reference, status: previous.status };
  await checkVelocityLimits(input.userId, input.amountMinor, CURRENCY);
  const { rows: acctRows } = await query<{
    bank_code: string;
    bank_name: string;
    account_name: string;
    account_number_encrypted: unknown;
    account_number_last4: string;
  }>(
    `SELECT bank_code, bank_name, account_name, account_number_encrypted, account_number_last4
     FROM bank_accounts WHERE id = $1 AND user_id = $2 AND verified = true`,
    [input.bankAccountId, input.userId]
  );
  const acct = acctRows[0];
  if (!acct) throw new BankAccountNotFoundError();

  const walletAccountId = await getUserWalletAccount(input.userId, CURRENCY);
  try {
    const result = await submitPayout(request, {
      bankCode: acct.bank_code,
      bankName: acct.bank_name,
      accountName: acct.account_name,
      accountNumberLast4: acct.account_number_last4,
      accountNumber: decryptPii(acct.account_number_encrypted as EncryptedEnvelope, bankAccountAad(input.userId)),
    }, walletAccountId);
    return { txnId: result.reference, status: result.status };
  } catch (error) {
    if (isWalletInsufficientError(error)) throw new InsufficientBalanceError();
    throw error;
  }
}
