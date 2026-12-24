import { newOrdersAllowed, requireProgramme } from "@/lib/security/programmes";
import { findBank } from "./banks";

// Payout provider abstraction for withdrawals (money out to the user's own bank).
// Only the simulator exists. A credential alone cannot enable a live adapter.
export interface AccountResolution {
  accountName: string;
}

export interface PayoutResult {
  // paid: money left immediately (mock/instant). pending: accepted, confirmed
  // later via provider webhook. failed: rejected, no money moved.
  status: "paid" | "pending" | "failed";
  vendorRef: string;
  reason?: string;
}

export interface PayoutParams {
  reference: string; // our transaction id (idempotency key for the provider)
  bankCode: string;
  accountNumber: string;
  accountName: string;
  amountMinor: number;
  currency: string;
}

export interface PayoutLookup {
  reference: string;
  provider: string;
  ownerId: string;
  destinationId: string;
  currency: string;
  amountMinor: number;
  kind: "withdrawal" | "business";
}

export interface AdjustmentEvidence extends PayoutLookup {
  status: "returned" | "reversed";
  vendorRef: string;
  eventRef: string;
}

export interface PayoutProvider {
  lookupAdjustment?(reference: string): Promise<AdjustmentEvidence | null>;
  id: string;
  resolveAccount(bankCode: string, accountNumber: string): Promise<AccountResolution | null>;
  sendPayout(params: PayoutParams): Promise<PayoutResult>;
  // Return independently verified fields from the original provider, or null
  // when the outcome cannot be established. A lookup must never submit.
  lookupPayout?(reference: string): Promise<(PayoutLookup & PayoutResult) | null>;
}

// Deterministic mock: resolves any 10-digit NUBAN to a placeholder name and
// reports the payout as paid. Lets the ledger reserve/settle path run for real.
const mockPayoutProvider: PayoutProvider = {
  id: "mock_payout",
  async resolveAccount(bankCode, accountNumber) {
    if (!/^\d{10}$/.test(accountNumber) || !findBank(bankCode)) return null;
    requireProgramme();
    return { accountName: "raviion TEST ACCOUNT" };
  },
  async sendPayout(params) {
    requireProgramme();
    return { status: "paid", vendorRef: `mock_payout_${params.reference}` };
  },
};

export function isPayoutConfigured(): boolean {
  return false;
}

export function getPayoutProvider(): PayoutProvider {
  if (!newOrdersAllowed()) {
    throw new Error("No approved payout provider");
  }
  return mockPayoutProvider;
}
