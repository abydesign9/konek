import { postVerifiedInflow } from "@/lib/ledger/inflow";
import { requireProgramme } from "@/lib/security/programmes";
import { query } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { getFinancialConfig } from "@/lib/config/financialConfig";
import { ngnAccountAdapter } from "@/vendors/ngnAccount";

// NGN reserved (virtual) account: a real bank account number tied to the user.
// Money sent to it credits the user's NGN wallet, mirroring the USD dollar
// account. Receive-only. The required KYC tier is admin-configurable (financial
// config), defaulting to transact-tier (BVN/NIN).

export class KycTierTooLowError extends Error {
  constructor() {
    super("A Naira account requires identity verification (BVN or NIN)");
    this.name = "KycTierTooLowError";
  }
}
export class AlreadyHasAccountError extends Error {
  constructor() {
    super("You already have a Naira account");
    this.name = "AlreadyHasAccountError";
  }
}

interface NairaAccount {
  id: string;
  accountNumber: string;
  bankName: string | null;
  status: string;
}

export async function getNairaAccount(userId: string): Promise<NairaAccount | null> {
  const { rows } = await query<{ id: string; account_number: string; bank_name: string | null; status: string }>(
    `SELECT id, account_number, bank_name, status FROM virtual_accounts WHERE user_id = $1 AND currency = 'NGN' LIMIT 1`,
    [userId]
  );
  const r = rows[0];
  return r ? { id: r.id, accountNumber: r.account_number, bankName: r.bank_name, status: r.status } : null;
}

// Provision a reserved account for the user. KYC-gated and one-per-user.
export async function createNairaAccount(userId: string): Promise<{ virtualAccountId: string }> {
  requireProgramme();
  const { rows: userRows } = await query<{ kyc_tier: number; full_name: string | null; email: string | null }>(
    `SELECT kyc_tier, full_name, email FROM identity_access WHERE id = $1`,
    [userId]
  );
  const user = userRows[0];
  const requiredTier = (await getFinancialConfig()).nairaAccountKycTier;
  if ((user?.kyc_tier ?? 0) < requiredTier) throw new KycTierTooLowError();

  const { rows: existing } = await query<{ id: string }>(
    `SELECT id FROM virtual_accounts WHERE user_id = $1 AND currency = 'NGN'`,
    [userId]
  );
  if (existing[0]) throw new AlreadyHasAccountError();

  // Production Monnify requires the user's BVN to reserve an account. raviion does
  // not store the raw BVN (PII is encrypted and not recoverable as plaintext by
  // design), so when the live adapter is enabled, capture the BVN at
  // provisioning time and pass it here. The mock reserves without it.
  const adapter = ngnAccountAdapter();
  const account = await adapter.createAccount({
    userId,
    name: user?.full_name ?? "raviion User",
    email: user?.email ?? `${userId}@raviion.app`,
  });

  const { rows } = await query<{ id: string }>(
    `INSERT INTO virtual_accounts (user_id, provider, provider_ref, currency, account_number, routing_number, bank_name, kyc_tier_required)
     VALUES ($1, $2, $3, 'NGN', $4, NULL, $5, $6) RETURNING id`,
    [userId, adapter.id, account.providerRef, account.accountNumber, account.bankName, requiredTier]
  );
  await logAudit(userId, "naira_account_created", "virtual_account", rows[0].id, { provider: adapter.id });
  return { virtualAccountId: rows[0].id };
}

// Called by the Monnify webhook handler once the signature verified. Re-fetches
// the authoritative inflow (never trusts the callback body) and credits the NGN
// wallet exactly once per inflow reference.
export async function creditNgnInflow(inflowRef: string) {
  const adapter = ngnAccountAdapter();
  const receipt = await adapter.verifyInflow(inflowRef);
  if (receipt.status !== "received") throw new Error("Inflow awaiting verification");
  return postVerifiedInflow(adapter.id,inflowRef,{ ...receipt, currency:"NGN" });
}
