import { postVerifiedInflow } from "@/lib/ledger/inflow";
import { requireProgramme, requireSimulation } from "@/lib/security/programmes";
import { query } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { mockFincraAdapter } from "@/vendors/dollarAccount/mockFincra";
import { DollarAccountAdapter } from "@/vendors/dollarAccount/types";

const REQUIRED_KYC_TIER = 2;
const adapter: DollarAccountAdapter = mockFincraAdapter;

export class KycTierTooLowError extends Error {
  constructor() {
    super(`A dollar account requires KYC tier ${REQUIRED_KYC_TIER} (liveness-verified)`);
    this.name = "KycTierTooLowError";
  }
}

export class AlreadyHasAccountError extends Error {
  constructor() {
    super("This account already has a dollar account");
    this.name = "AlreadyHasAccountError";
  }
}

export async function createGlobalAccount(
  userId: string,
  currency: "USD" | "GBP" | "EUR", payer="self"
): Promise<{ virtualAccountId: string }> {
  requireProgramme();
  if (!["USD","EUR","GBP"].includes(currency) || (payer!=="self" && !(currency==="USD" && ["salary","client","freelance"].includes(payer)))) throw new Error("Unsupported payer");
  const { rows: userRows } = await query<{ kyc_tier: number }>(`SELECT kyc_tier FROM identity_access WHERE id = $1`, [userId]);
  if ((userRows[0]?.kyc_tier ?? 0) < REQUIRED_KYC_TIER) throw new KycTierTooLowError();

  const { rows: existing } = await query<{ id: string }>(
    `SELECT id FROM virtual_accounts WHERE user_id = $1 AND currency = $2`,
    [userId, currency]
  );
  if (existing[0]) throw new AlreadyHasAccountError();

  const account = await adapter.createAccount(userId);

  const { rows } = await query<{ id: string }>(
    `INSERT INTO virtual_accounts (user_id, provider, provider_ref, currency, account_number, routing_number, bank_name, kyc_tier_required,receive_until,receive_generation,payer_class)
     SELECT $1,$2,$3,$4,$5,$6,$7,$8,now()+interval '30 days',identity_generation,$9
       FROM users u WHERE id=$1 AND identity_tier(u)>=2 AND country_code IN ('NG','GB','UK') RETURNING id`,
    [
      userId,
      adapter.id,
      account.providerRef,
      currency,
      "TEST-"+currency+"-"+account.accountNumber,
      "LAB-"+currency,
      "Konek test bank",
      REQUIRED_KYC_TIER,payer
    ]
  );
  if (!rows.length) throw new KycTierTooLowError();
  await logAudit(userId, "dollar_account_created", "virtual_account", rows[0].id);
  return { virtualAccountId: rows[0].id };
}

export async function creditDollarInflow(inflowRef: string) {
  requireSimulation();
  const receipt = await adapter.verifyInflow(inflowRef);
  if (receipt.status !== "received") throw new Error("Inflow awaiting verification");
  return postVerifiedInflow(adapter.id,inflowRef,receipt);
}
