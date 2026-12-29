import {reviewAllows} from "@/lib/business/productReview";
import { financialAccess } from "@/lib/business/financialAccess";
import { requireProgramme } from "@/lib/security/programmes";
import { query, withTransaction } from "@/lib/db";
import { getBusinessWalletAccount, getUserWalletAccount } from "@/lib/ledger/accounts";
import { getBalance } from "@/lib/ledger/balance";
import { postJournal } from "@/lib/ledger/postJournal";
import { withIdempotency } from "@/lib/idempotency";


// A business account keeps its own wallet ledger, completely separate from the
// owner's personal wallet (owner_type='business'). Businesses hold the same four
// display currencies as personal accounts.
export const BUSINESS_CURRENCIES = ["NGN", "USD", "GBP", "EUR"] as const;
export type BusinessCurrency = (typeof BUSINESS_CURRENCIES)[number];

export interface BusinessBalance {
  currency: BusinessCurrency;
  minor: number;
}

export async function getBusinessBalances(businessId: string): Promise<BusinessBalance[]> {
  // A dashboard read should never provision four new ledger accounts.
  const {rows}=await query<{currency:string;balance_minor:string|null}>(`SELECT a.currency,b.balance_minor
    FROM ledger_accounts a LEFT JOIN account_balances b ON b.account_id=a.id
    WHERE a.owner_type='business' AND a.owner_id=$1 AND a.kind='wallet'`,[businessId]);
  const amounts=new Map(rows.map(r=>[r.currency,Number(r.balance_minor??0)]));
  return BUSINESS_CURRENCIES.map(currency=>({currency,minor:amounts.get(currency)??0}));
}

export class BusinessFundingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BusinessFundingError";
  }
}

// Move money from the owner's personal wallet into the business wallet — an
// atomic, in-app double-entry transfer (no external provider). The ledger's
// non-negative guard rejects the debit if the owner's wallet is short, so this
// can never overdraw. Idempotent per key so a double-tap can't double-charge.
export async function fundBusinessFromOwner(input: {
  businessId: string;
  ownerUserId: string;
  currency: string;
  amountMinor: number;
  idempotencyKey: string;
}): Promise<{ balanceMinor: number }> {
  requireProgramme();
  await financialAccess(input.businessId,input.ownerUserId,"fund");
  const currency = String(input.currency).toUpperCase();
  if (!(BUSINESS_CURRENCIES as readonly string[]).includes(currency)) {
    throw new BusinessFundingError("Unsupported currency");
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new BusinessFundingError("Enter a valid amount");
  }

  await withIdempotency(
    `business_fund:${input.ownerUserId}:${input.idempotencyKey}`,
    { businessId: input.businessId, currency, amountMinor: input.amountMinor },
    async () => {
      const [ownerAccount, businessAccount] = await Promise.all([
        getUserWalletAccount(input.ownerUserId, currency),
        getBusinessWalletAccount(input.businessId, currency),
      ]);
      await withTransaction(async client=>{
        await financialAccess(input.businessId,input.ownerUserId,"fund",client);
        if (!await reviewAllows(input.businessId,"funding",client)) throw new Error("Product review required");
        const prior = (await client.query("SELECT * FROM business_funding_receipts WHERE owner_id=$1 AND request_key=$2",[input.ownerUserId,input.idempotencyKey])).rows[0];
        if (prior) {
          if (prior.business_id !== input.businessId || Number(prior.amount_minor)!==input.amountMinor || prior.currency!==currency)
            throw new BusinessFundingError("Funding details changed");
          return;
        }
        const {journalId} = await postJournal({
        journalType: "transfer",
        description: "Fund business wallet from owner",
        entries: [
          { accountId: ownerAccount, amountMinor: -input.amountMinor, currency },
          { accountId: businessAccount, amountMinor: input.amountMinor, currency },
        ],
        },client);
        await client.query("INSERT INTO business_funding_receipts(business_id,owner_id,request_key,amount_minor,currency,journal_id) VALUES ($1,$2,$3,$4,$5,$6)",
          [input.businessId,input.ownerUserId,input.idempotencyKey,input.amountMinor,currency,journalId]);
        await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'business_wallet_funded','business_account',$2,$3)",
          [input.ownerUserId,input.businessId,{currency,amountMinor:input.amountMinor,journalId}]);
      });
    }
  );

  const balanceMinor = await getBusinessWalletAccount(input.businessId, currency).then(getBalance);
  return { balanceMinor };
}

// The owner user id for a business (funding must come from the owner's wallet).
export async function getBusinessOwner(businessId: string): Promise<string | null> {
  const { rows } = await query<{ owner_user_id: string }>(
    `SELECT owner_user_id FROM business_accounts WHERE id = $1`,
    [businessId]
  );
  return rows[0]?.owner_user_id ?? null;
}
