import {syntheticBooks} from "@/lib/books/synthetic";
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
    return postVerified(client,reference,userId,amount,current.status);
  });
  if (credited) {
    await sendNotification(userId,"push","txn_receipt","Wallet funded",
      "₦"+(receipt.amountMinor/100).toLocaleString()+" was added to your wallet.").catch(()=>{});
    await recordDeposit(userId,receipt.amountMinor,"NGN","funding").catch(()=>{});
  }
  return credited;
}

async function postVerified(client:Pick<import("pg").Pool,"query">,reference:string,userId:string,amount:number,from:string){
    const wallet = await getOrCreateAccount("user",userId,"NGN","wallet",client);
    const gateway = await getOrCreateAccount("platform",null,"NGN","gateway",client);
    const { journalId } = await postJournal({txnId:reference,journalType:"funding",description:"Wallet funding via Paystack",
      entries:[{accountId:gateway,amountMinor:-amount,currency:"NGN"},{accountId:wallet,amountMinor:amount,currency:"NGN"}]},client);
    await client.query("UPDATE transactions SET status='delivered',journal_id=$2,updated_at=now() WHERE id=$1",[reference,journalId]);
    await client.query("INSERT INTO transaction_events(txn_id,from_status,to_status,detail) VALUES ($1,$2,'delivered',$3)",
      [reference,from,{reference,journalId}]);
    await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'wallet_funded','transaction',$2,$3)",
      [userId,reference,{journalId,amountMinor:amount,currency:"NGN"}]);
    return true;
}

// A bank row alone is never a payment receipt. Only completed sandbox intents qualify.
export async function testDeposit(client:Pick<import("pg").Pool,"query">,reference:string,post=false){
  if(!await syntheticBooks(client))return false;
  const {rows:[receipt]}=await client.query(`SELECT t.user_id,t.amount_minor FROM transactions t
    JOIN ngn_funding_intents i ON i.txn_id=t.id AND i.user_id=t.user_id AND i.amount_minor=t.amount_minor
    WHERE t.id::text=$1 AND t.vendor='paystack' AND t.vendor_ref=t.id::text AND t.type='fund_wallet'
    AND t.status='pending_vendor' AND t.journal_id IS NULL AND t.currency='NGN'
    AND t.failure_reason IS DISTINCT FROM 'risk_block' AND t.recipient->>'businessAccountId' IS NULL
    AND i.state='confirmed' AND t.vendor_response->'mock_completed'='true'::jsonb FOR UPDATE OF t,i`,[reference]);
  if(!receipt||!Number.isSafeInteger(Number(receipt.amount_minor))||Number(receipt.amount_minor)<=0)return false;
  return !post||postVerified(client,reference,receipt.user_id,Number(receipt.amount_minor),"pending_vendor");
}
