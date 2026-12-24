import { withTransaction } from "@/lib/db";
import { getOrCreateAccount } from "./accounts";
import { postJournal } from "./postJournal";
import { sendNotification } from "@/lib/notifications/send";
import { recordDeposit } from "@/lib/promotions/promotionsService";

interface Receipt {
  accountProviderRef: string;
  amountMinor: number;
  currency: string;
  senderName: string;
  senderBank: string;
  feeMinor?: number;
  payerClass?: string;
  ownerId?: string;
}

// Only provider-verification callers supply these fields. A reference is shared
// across the personal and business tables, including pre-migration receipts.
export async function postVerifiedInflow(provider: string, reference: string, receipt: Receipt) {
  const { currency, amountMinor: gross, feeMinor: fee = 0, accountProviderRef } = receipt;
  const amount = gross - fee;
  const credited = await withTransaction(async client => {
    const review = async (reason: string) => {
      await client.query("INSERT INTO financial_reviews(provider,reference,reason) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
        [provider,reference,reason]);
      return null;
    };
    if (!reference || !accountProviderRef || !Number.isSafeInteger(gross) || !Number.isSafeInteger(fee) ||
        fee < 0 || amount <= 0 || !(provider === "mock_fincra" ? ["USD","GBP","EUR"].includes(currency) :
          ["monnify","mock_monnify"].includes(provider) && currency === "NGN")) return review("invalid_receipt");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["inflow:"+reference]);
    const personal = await client.query(`SELECT id,user_id AS owner,currency,status,payer_class,receive_until IS NOT NULL AS enrolled,
      (receive_until>clock_timestamp() AND EXISTS(SELECT 1 FROM users u WHERE u.id=user_id AND identity_tier(u)>=2 AND u.identity_generation=receive_generation)) AS current
      FROM virtual_accounts WHERE provider=$1 AND provider_ref=$2 FOR SHARE`,[provider,accountProviderRef]);
    const business = await client.query("SELECT id,business_account_id AS owner,currency,status FROM business_virtual_accounts WHERE provider=$1 AND provider_ref=$2 FOR SHARE",[provider,accountProviderRef]);
    const accounts = [...personal.rows,...business.rows];
    if (accounts.length !== 1) return review("unknown_or_ambiguous_account");
    const account = accounts[0];
    if (account.currency !== currency || account.status !== "active") return review("currency_or_status_mismatch");
    if (account.enrolled && (!account.current || receipt.payerClass!==account.payer_class ||
      receipt.ownerId!==account.owner || gross<500 || gross>500000 || fee!==400)) return review("receiving_restricted");
    const company = business.rows.length === 1;
    const prior = await client.query(`SELECT virtual_account_id AS id,currency,amount_minor,false AS company FROM virtual_account_inflows WHERE provider_ref=$1
      UNION ALL SELECT business_virtual_account_id,currency,amount_minor,true FROM business_virtual_account_inflows WHERE provider_ref=$1`,[reference]);
    if (prior.rows.length) {
      const old = prior.rows[0];
      if (prior.rows.length !== 1 || old.id !== account.id || old.company !== company || old.currency !== currency ||
          Number(old.amount_minor) !== amount) return review("conflicting_replay");
      return null;
    }
    const wallet = await getOrCreateAccount(company ? "business" : "user",account.owner,currency,"wallet",client);
    const gateway = await getOrCreateAccount("platform",null,currency,"gateway",client);
    // Fees are segregated for reconciliation. This does not recognize revenue.
    const feeAccount = fee ? await getOrCreateAccount("platform",null,currency,"fee_clearing",client) : null;
    const kind = currency === "NGN" ? "va_inflow" : "dollar_inflow";
    const detail = { grossMinor:gross,feeMinor:fee,amountMinor:amount,currency,provider };
    const txnId = company ? undefined : (await client.query(`INSERT INTO transactions
      (user_id,idempotency_key,type,status,currency,amount_minor,recipient,vendor,vendor_ref)
      VALUES ($1,$2,$3,'delivered',$4,$5,$6,$7,$8) RETURNING id`,[account.owner,
      (currency === "NGN" ? "ngn_inflow:" : "dollar_inflow:")+reference,kind,currency,amount,
      {...detail,senderName:receipt.senderName,senderBank:receipt.senderBank},provider,reference])).rows[0].id;
    const { journalId } = await postJournal({txnId,journalType:"funding",description:currency+" virtual account inflow",
      entries:[{accountId:gateway,amountMinor:-gross,currency},{accountId:wallet,amountMinor:amount,currency},
        ...(feeAccount ? [{accountId:feeAccount,amountMinor:fee,currency}] : [])]},client);
    const args = [account.id,receipt.senderName,receipt.senderBank,amount,currency,reference];
    if (company) {
      await client.query(`INSERT INTO business_virtual_account_inflows(business_virtual_account_id,sender_name,sender_bank,amount_minor,currency,provider_ref)
        VALUES ($1,$2,$3,$4,$5,$6)`,args);
      await client.query(`INSERT INTO business_wallet_events(business_account_id,kind,amount_minor,currency,description,ref)
        VALUES ($1,$2,$3,$4,$5,$6)`,[account.owner,currency === "NGN" ? "naira_inflow" : "dollar_inflow",amount,currency,
        "Received from "+receipt.senderName,{journalId,...detail,senderBank:receipt.senderBank}]);
    } else {
      await client.query("UPDATE transactions SET journal_id=$2 WHERE id=$1",[txnId,journalId]);
      await client.query("INSERT INTO transaction_events(txn_id,to_status,detail) VALUES ($1,'delivered',$2)",[txnId,{journalId,inflowRef:reference}]);
      await client.query(`INSERT INTO virtual_account_inflows(virtual_account_id,sender_name,sender_bank,amount_minor,currency,provider_ref,txn_id,status)
        VALUES ($1,$2,$3,$4,$5,$6,$7,'credited')`,[...args,txnId]);
    }
    await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ('system',$1,$2,$3,$4)",
      [company ? "business_inflow_credited" : kind+"_credited",company ? "business_virtual_account" : "virtual_account",account.id,{...detail,journalId}]);
    return {company,owner:account.owner};
  });
  if (credited && !credited.company) {
    await sendNotification(credited.owner,"push","txn_receipt","Money received",
      currency+" "+(amount/100).toFixed(2)+" received.").catch(()=>{});
    await recordDeposit(credited.owner,amount,currency,"va_inflow").catch(()=>{});
  }
  return Boolean(credited);
}
