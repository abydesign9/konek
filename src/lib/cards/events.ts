import {withTransaction} from "@/lib/db";
import {requireSimulation} from "@/lib/security/programmes";
import {balance,CardError,digest,enabled,holderValid,minor,move,profile,record} from "./programme";

export interface CardEvidence {
 eventId:string; card:string; generation:number; owner:string; currency:string; reference:string;
 action:"authorize"|"capture"|"reverse"|"refund_pending"|"refund"|"decline"|"dispute_won"|"dispute_denied";
 amount:number; category:string; foreign?:boolean; authenticated?:boolean;
}
// Private, already verified issuer fixture boundary. Deliberately no browser endpoint.
export async function applyCardEvidence(e:CardEvidence){
 requireSimulation();
 const n=minor(e.amount),hash=digest({...e}),ref=e.eventId;
 if(!ref||!e.reference)throw new CardError("Missing issuer reference");
 return withTransaction(async c=>{
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["card_event:"+ref]);
  const prior=(await c.query("SELECT * FROM card_lab_events WHERE event_id=$1",[ref])).rows[0];
  if(prior){if(prior.digest!==hash)throw new CardError("Conflicting issuer evidence");return prior.result;}
  const p=await profile(c,e.card);
  if(p.owner_id!==e.owner||p.currency!==e.currency)throw new CardError("Issuer evidence mismatch");
  const old=(await c.query("SELECT * FROM card_purchases WHERE reference=$1 FOR UPDATE",[e.reference])).rows[0];
  let result:string=e.action;
  if(e.action==="authorize"||e.action==="decline"){
   if(old)throw new CardError("Purchase already recorded");
   if(p.generation!==e.generation||p.state!=="active"||p.blocked||!p.product_active||p.expired||!enabled(!!p.company_id,p.form,p.currency)||!await holderValid(c,p))throw new CardError("Spending blocked");
   const usage=Number((await c.query(`SELECT coalesce(sum(amount-released),0) AS total FROM card_purchases
    WHERE profile=$1 AND NOT declined AND created_at>=date_trunc('month',now())`,[p.id])).rows[0].total);
   const foreign=e.foreign?Math.ceil(n*p.fees.foreignRate/100000)+p.fees.foreignFixed:0;
   const available=await balance(c,p.wallet_linked?p.wallet:p.purse);
   const declined=e.action==="decline"||e.authenticated!==true||n>Number(p.per_purchase)||usage+n>Number(p.monthly)||
    !p.categories.includes(e.category)||available<n+p.fees.authorization+foreign;
   await c.query(`INSERT INTO card_purchases(profile,reference,amount,category,declined,released,generation)
    VALUES($1,$2,$3,$4,$5,$6,$7)`,[p.id,e.reference,n,e.category,declined,declined?n:0,e.generation]);
   if(declined){
    result="declined";
    await record(c,p,ref,"purchase_declined");
    if(e.action==="decline"&&available>=p.fees.decline)await move(c,p,ref,"decline_fee",p.fees.decline,"purse","fee_clearing","purchase");
    const count=await c.query("SELECT 1 FROM card_purchases WHERE profile=$1 AND declined AND created_at>now()-interval '24 hours' LIMIT 2",[p.id]);
    if(count.rowCount===2)await record(c,p,ref,"repeated_declines_freeze_available");
   }else{
    await move(c,p,ref,"purchase_hold",n,"purse","reserve","reservation");
    await move(c,p,ref,"authorization_fee",p.fees.authorization,"purse","fee_clearing","purchase");
    await move(c,p,ref,"foreign_merchant_fee",foreign,"purse","fee_clearing","purchase");
   }
  }else{
   if(!old||old.profile!==p.id||old.generation!==e.generation||old.category!==e.category||old.declined)throw new CardError("Original authorization required");
   const held=Number(old.amount)-Number(old.captured)-Number(old.released);
   if(e.action==="capture"||e.action==="reverse"){
    if(n>held)throw new CardError("Amount exceeds remaining hold");
    const capture=e.action==="capture";
    await c.query(capture?"UPDATE card_purchases SET captured=captured+$2 WHERE id=$1":"UPDATE card_purchases SET released=released+$2 WHERE id=$1",[old.id,n]);
    await move(c,p,ref,capture?"purchase_settled":"hold_reversed",n,"reserve",capture?"card_network":"purse",capture?"settlement":"release");
   }else if(e.action==="dispute_won"||e.action==="dispute_denied"){
    const remaining=Number(old.captured)-Number(old.refunded);
    if(!old.disputed||n!==remaining||Number(old.refund_due)>0)throw new CardError("Review original dispute and refunds");
    const result=await c.query("UPDATE card_claims SET state=$2 WHERE purchase=$1 AND state='open' RETURNING purchase",[old.id,e.action]);
    if(!result.rowCount)throw new CardError("Dispute already resolved");
    await c.query("UPDATE card_purchases SET disputed=false WHERE id=$1",[old.id]);
    if(e.action==="dispute_won"){
     await c.query("UPDATE card_purchases SET refunded=captured WHERE id=$1",[old.id]);
     await move(c,p,ref,"chargeback_credit",n,"card_network",p.state==="terminated"?"wallet":"purse","refund");
    }else await record(c,p,ref,"dispute_denied");
   }else if(e.action==="refund_pending"){
    if(n>Number(old.captured)-Number(old.refunded)-Number(old.refund_due))throw new CardError("Refund exceeds settlement");
    await c.query("UPDATE card_purchases SET refund_due=refund_due+$2 WHERE id=$1",[old.id,n]);
    await record(c,p,ref,"refund_pending",n);
   }else if(e.action==="refund"){
    if(n>Number(old.captured)-Number(old.refunded))throw new CardError("Refund exceeds settlement");
    await c.query("UPDATE card_purchases SET refunded=refunded+$2,refund_due=greatest(0,refund_due-$2) WHERE id=$1",[old.id,n]);
    if(old.disputed&&Number(old.refunded)+n===Number(old.captured)){
     await c.query("UPDATE card_claims SET state='merchant_refund' WHERE purchase=$1 AND state='open'",[old.id]);
     await c.query("UPDATE card_purchases SET disputed=false WHERE id=$1",[old.id]);
    }
    await move(c,p,ref,"refund_confirmed",n,"card_network",p.state==="terminated"?"wallet":"purse","refund");
   }else throw new CardError("Unknown issuer event");
  }
  await c.query("INSERT INTO card_lab_events(event_id,digest,result) VALUES($1,$2,$3)",[ref,hash,result]);
  return result;
 });
}
