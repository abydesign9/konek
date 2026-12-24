import { query, withTransaction } from "@/lib/db";
import { postJournal } from "@/lib/ledger/postJournal";
import { getOrCreateAccount } from "@/lib/ledger/accounts";
import { paymentGateway } from "@/lib/payments";
import { sendNotification } from "@/lib/notifications/send";
import { recordDeposit } from "@/lib/promotions/promotionsService";

// Only a verified receipt can close this specific funding instruction.
export async function creditFromPayment(reference: string) {
  const { rows } = await query(`SELECT user_id FROM transactions WHERE id=$1 AND type='fund_wallet'
    AND failure_reason IS DISTINCT FROM 'risk_block' AND vendor='paystack' AND vendor_ref=$2 AND currency='NGN' AND status IN ('pending_vendor','failed') AND journal_id IS NULL`,
    [reference,reference]);
  if (!rows.length) return false;
  const userId = rows[0].user_id;
  const receipt = await paymentGateway.verifyTransaction(reference);
  if (receipt.status === "pending") throw new Error("Funding awaiting verification");
  const credited = await withTransaction(async client => {
    const current = (await client.query(`SELECT * FROM transactions WHERE id=$1 AND user_id=$2 AND type='fund_wallet'
      AND failure_reason IS DISTINCT FROM 'risk_block' AND vendor='paystack' AND vendor_ref=$3 AND status IN ('pending_vendor','failed') AND journal_id IS NULL FOR UPDATE`,
      [reference,userId,reference])).rows[0];
    if (!current) return false;
    const amount = receipt.amountMinor;
    if (receipt.reference !== reference || receipt.currency !== "NGN" || current.currency !== receipt.currency ||
        !Number.isSafeInteger(amount) || amount <= 0 || Number(current.amount_minor) !== amount) {
      await client.query("INSERT INTO financial_reviews(provider,reference,reason) VALUES ('paystack',$1,'funding_mismatch') ON CONFLICT DO NOTHING",[reference]);
      return false;
    }
    if (receipt.status === "failed") {
      if (current.status !== "failed") {
        await client.query("UPDATE transactions SET status='failed',updated_at=now() WHERE id=$1",[reference]);
        await client.query("INSERT INTO transaction_events(txn_id,from_status,to_status) VALUES ($1,$2,'failed')",[reference,current.status]);
      }
      return false;
    }
    if (receipt.status !== "success") throw new Error("Unexpected receipt status");
    const wallet = await getOrCreateAccount("user",userId,"NGN","wallet",client);
    const gateway = await getOrCreateAccount("platform",null,"NGN","gateway",client);
    const { journalId } = await postJournal({txnId:reference,journalType:"funding",description:"Wallet funding via Paystack",
      entries:[{accountId:gateway,amountMinor:-amount,currency:"NGN"},{accountId:wallet,amountMinor:amount,currency:"NGN"}]},client);
    await client.query("UPDATE transactions SET status='delivered',journal_id=$2,updated_at=now() WHERE id=$1",[reference,journalId]);
    await client.query("INSERT INTO transaction_events(txn_id,from_status,to_status,detail) VALUES ($1,$2,'delivered',$3)",
      [reference,current.status,{reference,journalId}]);
    await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'wallet_funded','transaction',$2,$3)",
      [userId,reference,{journalId,amountMinor:amount,currency:"NGN"}]);
    return true;
  });
  if (credited) {
    await sendNotification(userId,"push","txn_receipt","Wallet funded",
      "₦"+(receipt.amountMinor/100).toLocaleString()+" was added to your wallet.").catch(()=>{});
    await recordDeposit(userId,receipt.amountMinor,"NGN","funding").catch(()=>{});
  }
  return credited;
}
