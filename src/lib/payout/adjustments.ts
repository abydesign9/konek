import { query, withTransaction } from "@/lib/db";
import { getOrCreateAccount } from "@/lib/ledger/accounts";
import { postJournal } from "@/lib/ledger/postJournal";
import { getPayoutProvider } from "./provider";

// Requery the original provider only. Never submit a payment or execute FX
// from an adjustment. A reference identifies the original transfer, not a user.
export async function reconcileAdjustments() {
  let provider;
  try { provider = getPayoutProvider(); } catch { return 0; }
  if (!provider.lookupAdjustment) return 0;
  const { rows } = await query(`SELECT reference FROM payout_attempts p
    WHERE p.provider=$1 AND p.state='paid' AND checked_at < now()-interval '5 minutes'
      AND NOT EXISTS (SELECT 1 FROM payout_adjustments a WHERE a.reference=p.reference)
    ORDER BY checked_at LIMIT 100`,[provider.id]);
  for (const {reference} of rows) {
    try {
      const proof = await provider.lookupAdjustment(reference);
      if (!proof) continue;
      await withTransaction(async client=>{
        const p = (await client.query("SELECT * FROM payout_attempts WHERE reference=$1 FOR UPDATE",[reference])).rows[0];
        if (p.state !== "paid" || (await client.query("SELECT 1 FROM payout_adjustments WHERE reference=$1",[reference])).rowCount) return;
        const amount = Number(p.amount_minor);
        if (!["returned","reversed"].includes(proof.status) || !proof.eventRef?.trim() ||
            !p.provider_ref || proof.vendorRef !== p.provider_ref || proof.reference !== reference ||
            proof.provider !== p.provider || proof.ownerId !== p.owner_id || proof.destinationId !== p.destination_id ||
            proof.kind !== p.kind || proof.currency !== p.currency || proof.amountMinor !== amount) throw new Error("Evidence mismatch");
        const personal = p.kind === "withdrawal";
        const wallet = await client.query(`SELECT 1 FROM ledger_accounts WHERE id=$1 AND owner_type=$2 AND owner_id=$3
          AND kind='wallet' AND currency=$4 FOR SHARE`,[p.wallet_id,personal?"user":"business",p.owner_id,p.currency]);
        if (!wallet.rowCount) throw new Error("Wallet mismatch");
        const changed = await client.query(personal ?
          `UPDATE transactions SET status=$2,updated_at=now() WHERE id=$1 AND status='delivered' AND type='withdrawal'
            AND user_id=$3 AND vendor_ref=$4 AND amount_minor=$5 AND currency=$6 AND recipient->>'bankAccountId'=$7 AND vendor=$8` :
          `UPDATE business_vendor_transfers SET status=$2,updated_at=now() WHERE id=$1 AND status='delivered'
            AND business_account_id=$3 AND vendor_ref=$4 AND amount_minor=$5 AND currency=$6 AND vendor_id=$7`,
          [reference,proof.status,p.owner_id,p.provider_ref,amount,p.currency,p.destination_id,...(personal?[p.provider]:[])]);
        if (changed.rowCount !== 1) throw new Error("Original payment mismatch");
        const source = await getOrCreateAccount(personal?"vendor":"platform",null,p.currency,"float",client);
        const {journalId} = await postJournal({txnId:personal?reference:undefined,journalType:"adjustment",
          description:"Payout "+proof.status+" "+reference,entries:[
            {accountId:source,currency:p.currency,amountMinor:-amount},
            {accountId:p.wallet_id,currency:p.currency,amountMinor:amount}]},client);
        await client.query("INSERT INTO payout_adjustments(reference,outcome,provider,event_ref,journal_id) VALUES ($1,$2,$3,$4,$5)",
          [reference,proof.status,p.provider,proof.eventRef,journalId]);
        if (personal) await client.query("INSERT INTO transaction_events(txn_id,from_status,to_status,detail) VALUES ($1,'delivered',$2,$3)",
          [reference,proof.status,{journalId}]);
        else await client.query(`INSERT INTO business_wallet_events(business_account_id,kind,amount_minor,currency,description,ref)
          VALUES ($1,$2,$3,$4,$5,$6)`,[p.owner_id,"vendor_"+proof.status,amount,p.currency,"Vendor payment "+proof.status,{journalId,transferId:reference}]);
        await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ('system',$1,'payout',$2,$3)",
          ["payout_"+proof.status,reference,{journalId,amountMinor:amount,currency:p.currency}]);
        await client.query("INSERT INTO adjustment_notices(reference) VALUES ($1)",[reference]);
      });
    } catch {
      await query("INSERT INTO financial_reviews(provider,reference,reason) VALUES ($1,$2,'adjustment_unconfirmed') ON CONFLICT DO NOTHING",[provider.id,reference]);
    } finally {
      await query("UPDATE payout_attempts SET checked_at=now() WHERE reference=$1",[reference]);
    }
  }
  return rows.length;
}
