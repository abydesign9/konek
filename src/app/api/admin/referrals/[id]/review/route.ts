import {getAdminSession} from "@/lib/admin/session";
import {roleHasPermission} from "@/lib/admin/permissions";
import {withTransaction} from "@/lib/db";
import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";
import {syntheticBooks} from "@/lib/books/synthetic";
import {getOrCreateAccount} from "@/lib/ledger/accounts";
import {postJournal} from "@/lib/ledger/postJournal";
import {randomUUID} from "node:crypto";

const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
// Never infer a qualifying purchase from dates or spend. Legacy awards that
// recorded cumulative spend alone have no uniquely attributable source sale.
export async function POST(req:Request,{params: paramsPromise}:{params: Promise<{id:string}>}){
  const params = await paramsPromise;
 if(!newOrdersAllowed())return unavailable();
 const staff=await getAdminSession();
 if(!staff||!await roleHasPermission(staff.role,"referrals.manage"))return reply({error:"Access denied."},403);
 const body=await req.json().catch(()=>null);
 if(!["preview","simulate"].includes(body?.action)||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(params.id))
   return reply({error:"Choose a referral and action."},400);
 return withTransaction(async db=>{
   const {rows:[link]}=await db.query(`SELECT c.id,c.referred_user_id AS buyer,k.user_id AS inviter,c.referrer_credit_minor AS amount
     FROM referral_conversions c JOIN referral_codes k ON k.code=c.referral_code
     WHERE c.id=$1 AND c.status='paid' AND c.referrer_credit_minor>0 AND k.user_id<>c.referred_user_id FOR UPDATE OF c`,[params.id]);
   if(!link)return reply({error:"No eligible paid reward."},409);
   const evidence=await db.query(`SELECT e.id AS reward,t.id AS sale,p.id AS credit,p.journal_id AS journal
     FROM reward_events e JOIN transactions t ON t.id::text=e.meta->>'qualifyingTransactionId'
     JOIN transactions p ON p.user_id=e.user_id AND p.idempotency_key='referral_credit:'||t.user_id::text
     WHERE e.user_id=$1 AND t.user_id=$2 AND e.kind='referral' AND e.credit_minor=$3 AND e.meta->>'role'='referrer'
       AND e.meta->>'referredUserId'=t.user_id::text AND t.status='refunded' AND t.currency='NGN'
       AND p.type='reward_credit' AND p.status='delivered' AND p.currency='NGN' AND p.amount_minor=e.credit_minor
       AND EXISTS(SELECT 1 FROM confirmed_returns f WHERE f.txn_id=t.id AND f.owner_id=t.user_id
          AND f.currency=t.currency AND f.amount_minor=t.amount_minor AND f.kind='external_refund')
     FOR SHARE OF t,p,e`,[link.inviter,link.buyer,link.amount]);
   if(evidence.rowCount!==1)return reply({error:"The credit needs one documented qualifying sale and a matching full refund. No adjustment was made."},409);
   const source=evidence.rows[0];
   const previous=await db.query("SELECT detail FROM audit_log WHERE action='referral_return_simulated' AND entity='referral' AND entity_id=$1",[params.id]);
   const fixtureLedger=!!source.journal&&await syntheticBooks(db);
   const result={sale:source.sale,credit:source.credit,reward:source.reward,amount:link.amount,simulatedOnly:true,fixtureLedger};
   if(previous.rowCount)return reply({...result,adjustment:previous.rows[0].detail.adjustment,alreadyReviewed:true});
   if(body.action==="preview")return reply(result);
   if(source.sale!==body.sale||source.reward!==body.reward||source.credit!==body.credit||link.amount!==body.amount)
     return reply({error:"Review the current credit and refund first."},409);
   // This is an Admin-only simulation. Never post to a real wallet or mutate reward balances.
   if(body.fixtureLedger!==fixtureLedger)return reply({error:"Refresh the refund preview."},409);
   let adjustment=randomUUID() as string;
   if(fixtureLedger){
     const wallet=await getOrCreateAccount("user",link.inviter,"NGN","wallet",db);
     const expense=await getOrCreateAccount("platform",null,"NGN","expense",db);
     const evidence=await db.query(`SELECT 1 FROM journals j JOIN ledger_entries l ON l.journal_id=j.id
       WHERE j.id=$1 AND j.txn_id=$2 AND j.journal_type='reward' GROUP BY j.id
       HAVING count(*)=2 AND bool_and(l.currency='NGN') AND bool_or(l.account_id=$3 AND l.amount_minor=$5::bigint)
       AND bool_or(l.account_id=$4 AND l.amount_minor=-$5::bigint)`,[source.journal,source.credit,wallet,expense,link.amount]);
     if(!evidence.rowCount||!(await db.query("SELECT 1 FROM account_balances WHERE account_id=$1 AND balance_minor>=$2 FOR UPDATE",[wallet,link.amount])).rowCount)
       return reply({error:"Check the original referral posting and available test balance."},409);
     adjustment=(await postJournal({journalType:"adjustment",description:"Test referral return "+params.id,entries:[
       {accountId:wallet,amountMinor:-Number(link.amount),currency:"NGN"},
       {accountId:expense,amountMinor:Number(link.amount),currency:"NGN"}]},db)).journalId;
   }
   const detail={...result,adjustment,referral:params.id};
   await db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES
     ($1,'referral_return_simulated','referral',$2,$3),
     ($1,'referral_reversal_preview','user',$4,$3::jsonb||'{"role":"inviter"}'::jsonb),
     ($1,'referral_reversal_preview','user',$5,$3::jsonb||'{"role":"buyer"}'::jsonb)`,
     [staff.adminUserId,params.id,detail,link.inviter,link.buyer]);
   return reply({...result,adjustment});
 });
}
