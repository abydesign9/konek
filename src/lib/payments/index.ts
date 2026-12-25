import { PaymentGateway } from "./types";
import { mockPaymentGateway } from "./mock";
import { paystackGateway } from "./paystack";
import { requireProgramme, simulationAllowed } from "@/lib/security/programmes";

export const paymentGateway: PaymentGateway = {
  async initialize(params) {
    requireProgramme();
    return mockPaymentGateway.initialize(params);
  },
  async verifyTransaction(reference) {
    if (simulationAllowed()) return mockPaymentGateway.verifyTransaction(reference);
    // Keep verification of existing real receipts separate from new funding.
    if (!process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_live_")) throw new Error("Verification unavailable");
    return paystackGateway.verifyTransaction(reference);
  },
};
