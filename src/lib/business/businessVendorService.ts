import { financialAccess } from "@/lib/business/financialAccess";
import { requireProgramme } from "@/lib/security/programmes";
import { query } from "@/lib/db";
import { existingPayout, submitPayout } from "@/lib/payout/instructions";
import { getBusinessWalletAccount } from "@/lib/ledger/accounts";
import { isWalletInsufficientError } from "@/lib/ledger/reservations";
import { decryptPii, encryptPii, type EncryptedEnvelope } from "@/lib/crypto/pii";
import { getPayoutProvider } from "@/lib/payout/provider";
import { findBank } from "@/lib/payout/banks";
import { logAudit } from "@/lib/audit";

const CURRENCY = "NGN"; // vendor payouts settle over the same NGN payout rail as personal withdrawals

function vendorAad(businessId: string): string {
  return `vendor:${businessId}`;
}

export class InvalidBankDetailsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidBankDetailsError";
  }
}

export class VendorNotFoundError extends Error {
  constructor() {
    super("Vendor not found");
    this.name = "VendorNotFoundError";
  }
}

export class DuplicateVendorError extends Error {
  constructor() {
    super("You already have a vendor saved with this bank and account number");
    this.name = "DuplicateVendorError";
  }
}

export class InsufficientBusinessBalanceError extends Error {
  constructor() {
    super("Insufficient business wallet balance");
    this.name = "InsufficientBusinessBalanceError";
  }
}

export interface Vendor {
  id: string;
  name: string;
  bank_code: string;
  bank_name: string;
  account_name: string;
  account_number_last4: string;
}

export async function listVendors(businessId: string): Promise<Vendor[]> {
  const { rows } = await query<Vendor>(
    `SELECT id, name, bank_code, bank_name, account_name, account_number_last4
     FROM business_vendors WHERE business_account_id = $1 ORDER BY created_at DESC`,
    [businessId]
  );
  return rows;
}

// Add a saved vendor payee — resolves the account name with the payout
// provider first, same verification step as a personal linked bank account.
export async function addVendor(
  businessId: string,
  actorUserId: string,
  input: { name: string; bankCode: string; accountNumber: string }
): Promise<{ id: string }> {
  const bank = findBank(input.bankCode);
  if (!bank) throw new InvalidBankDetailsError("Choose a valid bank");
  if (!/^\d{10}$/.test(input.accountNumber)) throw new InvalidBankDetailsError("Enter a valid 10-digit account number");

  const resolved = await getPayoutProvider().resolveAccount(bank.code, input.accountNumber);
  if (!resolved) throw new InvalidBankDetailsError("Could not verify that account. Check the number and bank.");

  const last4 = input.accountNumber.slice(-4);
  const encrypted = JSON.stringify(encryptPii(input.accountNumber, vendorAad(businessId)));

  let rows;
  try {
    ({ rows } = await query<{ id: string }>(
      `INSERT INTO business_vendors (business_account_id, created_by, name, bank_code, bank_name, account_name, account_number_encrypted, account_number_last4)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8) RETURNING id`,
      [businessId, actorUserId, input.name.trim().slice(0, 120), bank.code, bank.name, resolved.accountName, encrypted, last4]
    ));
  } catch (err) {
    if (err instanceof Error && "code" in err && (err as { code: string }).code === "23505") {
      throw new DuplicateVendorError();
    }
    throw err;
  }
  await logAudit(actorUserId, "vendor_added", "vendor", rows[0].id, { businessId, bankCode: bank.code, last4 });
  return { id: rows[0].id };
}

export interface VendorTransferResult {
  transferId: string;
  status: "delivered" | "pending" | "failed" | "returned" | "reversed";
}

// Pay a saved vendor out of the business's own wallet balance. Reserve/settle/
// release directly against the business ledger account (mirrors withdrawService's
// pattern) rather than reusing the personal `reservations` table, which is
// keyed to a single user_id.
export async function sendVendorTransfer(
  businessId: string,
  actorUserId: string,
  input: { vendorId: string; amountMinor: number; idempotencyKey: string }
): Promise<VendorTransferResult> {
  requireProgramme();
  await financialAccess(businessId,actorUserId,"pay");
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new InvalidBankDetailsError("Enter a valid amount");
  }

  const request = {
    kind: "business" as const, ownerId: businessId, actorId: actorUserId,
    destinationId: input.vendorId, amountMinor: input.amountMinor, requestKey: input.idempotencyKey,
  };
  const previous = await existingPayout(request);
  if (previous) return { transferId: previous.reference, status: previous.status };
  const { rows: vendorRows } = await query<{
    bank_code: string;
    bank_name: string;
    account_name: string;
    account_number_encrypted: unknown;
    account_number_last4: string;
  }>(
    `SELECT bank_code, bank_name, account_name, account_number_encrypted, account_number_last4
     FROM business_vendors WHERE id = $1 AND business_account_id = $2`,
    [input.vendorId, businessId]
  );
  const vendor = vendorRows[0];
  if (!vendor) throw new VendorNotFoundError();

  const walletAccountId = await getBusinessWalletAccount(businessId, CURRENCY);
  try {
    const result = await submitPayout(request, {
      bankCode: vendor.bank_code,
      bankName: vendor.bank_name,
      accountName: vendor.account_name,
      accountNumberLast4: vendor.account_number_last4,
      accountNumber: decryptPii(vendor.account_number_encrypted as EncryptedEnvelope, vendorAad(businessId)),
    }, walletAccountId);
    return { transferId: result.reference, status: result.status };
  } catch (error) {
    if (isWalletInsufficientError(error)) throw new InsufficientBusinessBalanceError();
    throw error;
  }
}

export async function listVendorTransfers(businessId: string) {
  const { rows } = await query(
    `SELECT t.id, t.amount_minor, t.currency, t.status, t.vendor_ref, t.created_at,
            v.name AS vendor_name, v.bank_name, v.account_number_last4
     FROM business_vendor_transfers t
     JOIN business_vendors v ON v.id = t.vendor_id
     WHERE t.business_account_id = $1
     ORDER BY t.created_at DESC
     LIMIT 50`,
    [businessId]
  );
  return rows;
}
