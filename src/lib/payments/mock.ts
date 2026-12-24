import { requireSimulation } from "@/lib/security/programmes";
import { query } from "@/lib/db";
import { InitializeParams, InitializeResult, PaymentGateway, VerifyResult } from "./types";

// Stands in for Paystack until PAYSTACK_SECRET_KEY is live. "Checkout" is a
// local page (/wallet/fund/mock-checkout) that, on approval, fires a
// properly-signed webhook at our real /api/webhooks/paystack endpoint —
// so the signature-verify -> store-raw -> re-fetch-and-credit path is
// exercised exactly as it will be in production.
export const mockPaymentGateway: PaymentGateway = {
  async initialize({ reference, callbackUrl }: InitializeParams): Promise<InitializeResult> {
    requireSimulation();
    return {
      authorizationUrl: `${callbackUrl.replace(/\/wallet\/fund\/success.*/, "")}/wallet/fund/mock-checkout?reference=${reference}`,
      reference,
    };
  },

  async verifyTransaction(reference: string): Promise<VerifyResult> {
    requireSimulation();
    // Re-fetch from our own record of what was authorized — never trust the
    // webhook payload's amount. A real adapter calls GET /transaction/verify/:reference.
    const { rows } = await query<{ amount_minor: string; currency: string; vendor_response: { mock_completed?: boolean } | null }>(
      `SELECT t.amount_minor,t.currency,t.vendor_response FROM transactions t
       LEFT JOIN ngn_funding_intents i ON i.txn_id=t.id WHERE t.id=$1 AND
       (i.txn_id IS NULL OR (i.state='confirmed' AND i.user_id=t.user_id AND i.amount_minor=t.amount_minor
        AND t.recipient->>'businessAccountId' IS NULL))`,
      [reference]
    );
    const txn = rows[0];
    if (!txn) return { reference, status: "pending", amountMinor: 0, currency: "NGN" };

    const completed = txn.vendor_response?.mock_completed === true;
    return {
      reference,
      status: completed ? "success" : "pending",
      amountMinor: Number(txn.amount_minor),
      currency: txn.currency,
    };
  },
};
