import { randomUUID } from "node:crypto";
import { query, withTransaction } from "@/lib/db";
import { paymentGateway } from "@/lib/payments";
import { requireProgramme, simulationAllowed } from "@/lib/security/programmes";
import { creditFromPayment } from "./creditFromPayment";

const checkout = (id:string) => "/wallet/fund/mock-checkout?reference="+id;
const statusUrl = (id:string) => "/wallet/fund/success?reference="+id;

export async function beginFunding(owner:string, amount:number, key:string) {
  requireProgramme();
  const attempt = await withTransaction(async c => {
    const user = await c.query("SELECT id FROM users u WHERE id=$1 AND identity_tier(u)>=1 FOR UPDATE",[owner]);
    if (!user.rowCount) return { error:"Verification required", status:403 };
    const prior = (await c.query(`SELECT t.id,t.type,t.currency,t.amount_minor,t.status,i.state,
      t.idempotency_key=$2 AS replay,t.recipient->>'businessAccountId' AS business
      FROM transactions t LEFT JOIN ngn_funding_intents i ON i.txn_id=t.id AND i.user_id=t.user_id AND i.amount_minor=t.amount_minor
      WHERE t.user_id=$1 AND (t.idempotency_key=$2 OR (t.type='fund_wallet' AND t.currency='NGN'
        AND t.recipient->>'businessAccountId' IS NULL AND t.amount_minor=$3 AND t.status IN ('initiated','pending_vendor')))
      ORDER BY replay DESC NULLS LAST,t.created_at DESC LIMIT 1`,[owner,key,amount])).rows[0];
    if (prior) {
      if (prior.business!==null || prior.type!=="fund_wallet" || prior.currency!=="NGN" || Number(prior.amount_minor)!==amount)
        return {error:"Request key already used for different details", status:409};
      if (!prior.replay) return {error:"A payment for this amount is already open. Check wallet activity.",status:409};
      return { id:prior.id as string, ready:prior.state==="ready" && prior.status==="pending_vendor" };
    }
    const id=randomUUID();
    await c.query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor,vendor,vendor_ref)
      VALUES($1,$2,$3,'fund_wallet','pending_vendor','NGN',$4,'paystack',$5)`,[id,owner,key,amount,id]);
    await c.query("INSERT INTO ngn_funding_intents(txn_id,user_id,amount_minor) VALUES($1,$2,$3)",[id,owner,amount]);
    await c.query("INSERT INTO transaction_events(txn_id,from_status,to_status) VALUES($1,'initiated','pending_vendor')",[id]);
    return {id, fresh:true};
  });
  if ("error" in attempt) return Response.json({error:attempt.error},{status:attempt.status});
  const txnId=attempt.id;
  let ready=attempt.ready;
  if (attempt.fresh) {
    try {
      const result=await paymentGateway.initialize({reference:txnId,email:owner+"@example.invalid",
        currency:"NGN",amountMinor:amount,callbackUrl:statusUrl(txnId)});
      ready=result.reference===txnId && result.authorizationUrl===checkout(txnId);
    } catch { ready=false; }
    await withTransaction(async c=>{
      await c.query("UPDATE ngn_funding_intents SET state=$2 WHERE txn_id=$1 AND state='submitted'",[txnId,ready?"ready":"unknown"]);
      if (!ready) await c.query("INSERT INTO financial_reviews(provider,reference,reason) VALUES ('paystack',$1,'funding_ack_unknown') ON CONFLICT DO NOTHING",[txnId]);
    });
  }
  return Response.json({txnId,authorizationUrl:ready?checkout(txnId):statusUrl(txnId)},{status:ready?200:202});
}

export async function recoverNgnFunding() {
  if (!simulationAllowed()) return;
  await query(`INSERT INTO financial_reviews(provider,reference,reason)
    SELECT 'paystack',txn_id::text,'funding_ack_unknown' FROM ngn_funding_intents
    WHERE state='submitted' AND created_at<now()-interval '5 minutes' ON CONFLICT DO NOTHING`);
  const {rows}=await query(`SELECT t.id FROM transactions t JOIN ngn_funding_intents i ON i.txn_id=t.id
    WHERE i.state='confirmed' AND t.status='pending_vendor' AND i.user_id=t.user_id AND i.amount_minor=t.amount_minor
    ORDER BY t.updated_at LIMIT 50`);
  for (const row of rows) await creditFromPayment(row.id);
}
