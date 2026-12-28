import { requireProgramme } from "@/lib/security/programmes";
import { query } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { mockFincraAdapter } from "@/vendors/dollarAccount/mockFincra";
import type { DollarAccountAdapter } from "@/vendors/dollarAccount/types";
import { ngnAccountAdapter } from "@/vendors/ngnAccount";

const dollarAdapter: DollarAccountAdapter = mockFincraAdapter;

export interface BusinessVirtualAccount {
  id: string;
  currency: "NGN" | "USD";
  account_number: string;
  routing_number: string | null;
  bank_name: string | null;
  status: string;
}

export class AlreadyHasBusinessAccountError extends Error {
  constructor() {
    super("This business already has an account in this currency");
    this.name = "AlreadyHasBusinessAccountError";
  }
}

export async function listBusinessVirtualAccounts(businessId: string): Promise<BusinessVirtualAccount[]> {
  const { rows } = await query<BusinessVirtualAccount>(
    `SELECT id, currency, CASE WHEN status='active' THEN account_number ELSE '' END AS account_number,
            CASE WHEN status='active' THEN routing_number END AS routing_number, bank_name, status
     FROM business_virtual_accounts WHERE business_account_id = $1 ORDER BY currency`,
    [businessId]
  );
  return rows;
}

async function assertNoExistingAccount(businessId: string, currency: string): Promise<void> {
  const { rows } = await query<{ id: string }>(
    `SELECT id FROM business_virtual_accounts WHERE business_account_id = $1 AND currency = $2`,
    [businessId, currency]
  );
  if (rows[0]) throw new AlreadyHasBusinessAccountError();
}

// Dedicated USD receiving account for the business, same mock Fincra adapter
// personal dollar accounts use.
export async function createBusinessDollarAccount(businessId: string, actorUserId: string): Promise<{ id: string }> {
  requireProgramme();
  await assertNoExistingAccount(businessId, "USD");
  const account = await dollarAdapter.createAccount(businessId);
  const { rows } = await query<{ id: string }>(
    `INSERT INTO business_virtual_accounts (business_account_id, provider, provider_ref, currency, account_number, routing_number, bank_name)
     VALUES ($1, $2, $3, 'USD', $4, $5, $6) RETURNING id`,
    [businessId, dollarAdapter.id, account.providerRef, account.accountNumber, account.routingNumber, account.bankName]
  );
  await logAudit(actorUserId, "business_dollar_account_created", "business_virtual_account", rows[0].id, { businessId });
  return { id: rows[0].id };
}

// Dedicated NGN receiving account, same mock Monnify (or configured) adapter
// personal Naira accounts use. The provider needs a contact email — the
// business owner's, since the business itself has none on file.
export async function createBusinessNairaAccount(businessId: string, legalName: string, actorUserId: string): Promise<{ id: string }> {
  requireProgramme();
  await assertNoExistingAccount(businessId, "NGN");
  const { rows: ownerRows } = await query<{ email: string | null }>(
    `SELECT u.email FROM business_accounts b JOIN users u ON u.id = b.owner_user_id WHERE b.id = $1`,
    [businessId]
  );
  const adapter = ngnAccountAdapter();
  const account = await adapter.createAccount({
    userId: businessId,
    name: legalName,
    email: ownerRows[0]?.email ?? `${businessId}@raviion.app`,
  });
  const { rows } = await query<{ id: string }>(
    `INSERT INTO business_virtual_accounts (business_account_id, provider, provider_ref, currency, account_number, bank_name)
     VALUES ($1, $2, $3, 'NGN', $4, $5) RETURNING id`,
    [businessId, adapter.id, account.providerRef, account.accountNumber, account.bankName]
  );
  await logAudit(actorUserId, "business_naira_account_created", "business_virtual_account", rows[0].id, { businessId });
  return { id: rows[0].id };
}

