import {recordLabDecision} from "./lab";
import type {Pool} from "pg";
import {query,withTransaction} from "@/lib/db";
import {requireProgramme,simulationAllowed,newOrdersAllowed} from "@/lib/security/programmes";
import {getOrCreateAccount} from "@/lib/ledger/accounts";
import {postJournal} from "@/lib/ledger/postJournal";

export type Client=Pick<Pool,"query">;
export class MoneyError extends Error {
  constructor(message:string,readonly status=409){super(message);}
}
export const rates:Record<string,number>={USD:1500,GBP:1950,EUR:1650};
export const directory=[
  {code:"044",number:"0000000011",name:"Ada Example",bank:"Access Bank"},
  {code:"058",number:"0000000022",name:"Tobi Example",bank:"GTBank"}
];
export type Input=Record<string,unknown>;
export function amount(value:unknown){
  if(typeof value!=="number"||!Number.isSafeInteger(value)||value<100||value>500000) throw new MoneyError("Enter 1.00 to 5,000.00",400);
  return value;
}
export function currency(value:unknown){
  if(typeof value!=="string"||!Object.prototype.hasOwnProperty.call(rates,value)) throw new MoneyError("Unsupported currency",400);
  return value;
}
export async function eligible(c:Client,owner:string){
  const u=(await c.query(`SELECT u.full_name,u.identity_generation,u.country_code FROM users u
    WHERE u.id=$1 AND identity_tier(u)>=2 AND NOT EXISTS(SELECT 1 FROM personal_access p WHERE p.user_id=u.id AND p.payout_hold_until>now())
    AND NOT EXISTS(SELECT 1 FROM money_returns r JOIN transactions t ON t.id=r.txn WHERE t.user_id=u.id AND r.state='review')
    FOR UPDATE`,[owner])).rows[0];
  if(!u) throw new MoneyError("Verification or account review required",403);
  return u;
}

export async function prepare(c:Client,owner:string,b:Input){
  requireProgramme();
  const u=await eligible(c,owner);
  if(b.action==="beneficiary"){
    const match=directory.find(d=>d.code===b.bankCode && d.number===b.accountNumber && d.name===b.name);
    if(!match) throw new MoneyError("Bank, number and resolved name must match the test directory",422);
    if(b.replace){
      const old=await c.query("UPDATE money_beneficiaries SET retired=true,version=version+1 WHERE id::text=$1 AND owner_id=$2 AND NOT retired",[b.replace,owner]);
      if(!old.rowCount) throw new MoneyError("Recipient unavailable");
    }
    if(b.save===true){
      const saved=(await c.query("SELECT id,display_name,ending FROM money_beneficiaries WHERE owner_id=$1 AND destination=$2 AND ending=$3 AND saved AND NOT retired FOR UPDATE",[owner,match.code,match.number.slice(-4)])).rows[0];
      if(saved) return saved;
    }
    return (await c.query(`INSERT INTO money_beneficiaries(owner_id,destination,display_name,ending,saved)
      VALUES($1,$2,$3,$4,$5) RETURNING id,display_name,ending`,[owner,match.code,match.name,match.number.slice(-4),b.save===true])).rows[0];
  }
  const source=currency(b.from),gross=amount(b.amountMinor);
  const recipient=b.beneficiaryId?(await c.query(`SELECT * FROM money_beneficiaries WHERE id::text=$1 AND owner_id=$2 AND NOT retired FOR SHARE`,[b.beneficiaryId,owner])).rows[0]:null;
  if(b.beneficiaryId&&(!recipient||source!=="GBP"||!["GB","UK"].includes(u.country_code)||b.purpose!=="family_support"||gross>100000))
    throw new MoneyError("Only verified UK family support up to GBP 1,000 is simulated",403);
  const fee=recipient?0:Math.ceil(gross/200);
  const net=(gross-fee)*rates[source];
  const q=(await c.query(`INSERT INTO money_quotes(owner_id,generation,source,gross,fee,rate,net,beneficiary,version,destination,ending,recipient,purpose)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
    [owner,u.identity_generation,source,gross,fee,rates[source],net,recipient?.id,recipient?.version,recipient?.destination,recipient?.ending,recipient?.display_name,recipient?"family_support":"balance_conversion"])).rows[0];
  await c.query("UPDATE money_quotes q SET terms=money_terms(q) WHERE id=$1",[q.id]);
  return {id:q.id};
}
async function event(c:Client,id:string,stage:string,journal?:string){
  await c.query("UPDATE money_quotes SET state=$2 WHERE id=$1",[id,stage]);
  await c.query("INSERT INTO money_events(quote_id,stage,journal_id) VALUES($1,$2,$3)",[id,stage,journal]);
  await recordLabDecision(c,id,stage);
  await c.query(`INSERT INTO notifications(user_id,channel,kind,title,body)
    SELECT owner_id,'in_app','txn_receipt','Wallet activity',$2 FROM money_quotes WHERE id=$1`,
    [id,"Payment "+id.slice(0,8)+" · "+stage.replace(/_/g," ")]);
}
const platform=(c:Client,ccy:string,kind:string)=>getOrCreateAccount("platform",null,ccy,kind,c);
const entry=(accountId:string,amountMinor:number,currency:string)=>({accountId,amountMinor,currency});
export async function accept(c:Client,owner:string,b:Input,key:string){
  requireProgramme();
  const u=await eligible(c,owner);
  const q=(await c.query(`SELECT * FROM money_quotes q WHERE id::text=$1 AND owner_id=$2 AND state='quoted'
    AND expires_at>clock_timestamp() AND terms=money_terms(q) AND generation=$3 FOR UPDATE`,[b.quoteId,owner,u.identity_generation])).rows[0];
  if(!q||q.provider!=="konek_lab_v1"||q.rate!==rates[q.source]||Number(q.fee)!==(q.beneficiary?0:Math.ceil(Number(q.gross)/200)))
    throw new MoneyError("Quote expired or changed. Request another quote.");
  if(q.beneficiary){
    const valid=await c.query(`SELECT 1 FROM money_beneficiaries WHERE owner_id=$1 AND id=$2 AND version=$3 AND destination=$4
      AND ending=$5 AND display_name=$6 AND NOT retired FOR SHARE`,[owner,q.beneficiary,q.version,q.destination,q.ending,q.recipient]);
    if(!valid.rowCount||!["GB","UK"].includes(u.country_code)) throw new MoneyError("Recipient changed. Review a new quote.");
  }
  const recent=(await c.query(`SELECT coalesce(sum(gross),0) AS total,count(*) AS n,
    bool_or((state IN ('reserved','sent','review') OR (state='converted' AND beneficiary IS NOT NULL)) AND destination IS NOT DISTINCT FROM $3 AND ending IS NOT DISTINCT FROM $5 AND gross=$4) AS duplicate
    FROM money_quotes WHERE owner_id=$1 AND source=$2 AND accepted_at>now()-interval '24 hours'`,[owner,q.source,q.destination,q.gross,q.ending])).rows[0];
  const gross=Number(q.gross);
  if(recent.duplicate||Number(recent.total)+gross>500000||Number(recent.n)>=10) throw new MoneyError("Check pending payments or your daily test limit.");
  const wallet=await getOrCreateAccount("user",owner,q.source,"wallet",c);
  const balance=(await c.query("SELECT balance_minor FROM account_balances WHERE account_id=$1 FOR UPDATE",[wallet])).rows[0];
  if(!balance||Number(balance.balance_minor)<gross) throw new MoneyError("Insufficient available balance",402);
  const accepted=await c.query("UPDATE money_quotes SET accepted_at=clock_timestamp(),request_key=$2 WHERE id=$1 AND expires_at>clock_timestamp()",[q.id,key]);
  if(!accepted.rowCount) throw new MoneyError("Quote expired");
  const {journalId}=await postJournal({journalType:"reservation",description:"Reserve "+q.id,entries:[
    entry(wallet,-gross,q.source),entry(await platform(c,q.source,"reserve"),gross,q.source)]},c);
  await event(c,q.id,"reserved",journalId);
  return {id:q.id,state:"reserved"};
}

// Only the lab adapter supplies a result. No client may set the stage, rate or outcome.
export async function advance(id:string,owner?:string){
  if(!simulationAllowed()) return;
  return withTransaction(async c=>{
    const q=(await c.query(`SELECT *,terms=money_terms(q) AS intact FROM money_quotes q
      WHERE id::text=$1 AND ($2::uuid IS NULL OR owner_id=$2) AND accepted_at IS NOT NULL FOR UPDATE`,[id,owner])).rows[0];
    if(!q||!["reserved","converted","sent","received"].includes(q.state)||(!q.beneficiary&&q.state==="converted")) return;
    if(!newOrdersAllowed()&&["reserved","converted"].includes(q.state)) return;
    const result=(await c.query(`SELECT o.outcome FROM money_lab_outcomes o JOIN money_quotes q ON q.id=o.quote_id
      WHERE o.quote_id=$1 AND o.stage=$2 AND o.terms=q.terms AND o.instruction IS NOT NULL FOR SHARE OF o`,[id,q.state])).rows[0]?.outcome??"unknown";
    if(!q.intact||result==="unknown"){
      if(q.state!=="received") await c.query("INSERT INTO financial_reviews(provider,reference,reason) VALUES('konek_lab_v1',$1,'ambiguous_stage') ON CONFLICT DO NOTHING",[id]);
      return;
    }
    if(q.beneficiary&&q.state==="converted"){
      const valid=await c.query(`SELECT 1 FROM money_beneficiaries b JOIN users u ON u.id=b.owner_id WHERE b.id=$1 AND b.owner_id=$2
        AND b.version=$3 AND NOT retired AND identity_tier(u)>=2 AND identity_generation=$4
        AND b.destination=$5 AND b.ending=$6 AND b.display_name=$7
        AND NOT EXISTS(SELECT 1 FROM personal_access WHERE user_id=u.id AND payout_hold_until>now()) FOR SHARE OF b,u`,
        [q.beneficiary,q.owner_id,q.version,q.generation,q.destination,q.ending,q.recipient]);
      if(!valid.rowCount){
        await c.query("INSERT INTO financial_reviews(provider,reference,reason) VALUES('konek_lab_v1',$1,'payout_recheck') ON CONFLICT DO NOTHING",[id]);
        return;
      }
    }
    const gross=Number(q.gross),fee=Number(q.fee),net=Number(q.net),src=q.source;
    const wallet=(ccy:string)=>getOrCreateAccount("user",q.owner_id,ccy,"wallet",c);
    if(q.state==="reserved"){
      const rejected=result==="rejected";
      if(!rejected&&result!=="confirmed") return;
      const entries=[entry(await platform(c,src,"reserve"),-gross,src)];
      if(rejected) entries.push(entry(await wallet(src),gross,src));
      else {
        entries.push(entry(await platform(c,src,"fx"),gross-fee,src));
        if(fee) entries.push(entry(await platform(c,src,"fee_clearing"),fee,src));
        entries.push(entry(await platform(c,"NGN","fx"),-net,"NGN"),
          entry(q.beneficiary?await platform(c,"NGN","reserve"):await wallet("NGN"),net,"NGN"));
      }
      const {journalId}=await postJournal({journalType:rejected?"release":"transfer",description:"Conversion "+id,entries},c);
      await event(c,id,rejected?"failed":"converted",journalId);
    }else if(q.state==="converted"){
      if(!["confirmed","rejected"].includes(result)) return;
      const failed=result==="rejected";
      const {journalId}=await postJournal({journalType:failed?"release":"settlement",description:"Bank dispatch "+id,entries:[
        entry(await platform(c,"NGN","reserve"),-net,"NGN"),
        entry(failed?await wallet("NGN"):await platform(c,"NGN","payout"),net,"NGN")]},c);
      await event(c,id,failed?"payout_failed":"sent",journalId);
    }else if(result==="returned"||result==="rejected"){
      const {journalId}=await postJournal({journalType:"adjustment",description:"Bank return "+id,entries:[
        entry(await platform(c,"NGN","payout"),-net,"NGN"),entry(await wallet("NGN"),net,"NGN")]},c);
      await event(c,id,"returned",journalId);
    }else if(q.state==="sent"&&result==="confirmed") await event(c,id,"received");
  });
}
export async function recoverTransfers(){
  if(!simulationAllowed()) return;
  const rows=await query(`SELECT q.id FROM money_quotes q WHERE state='reserved' OR (beneficiary IS NOT NULL AND state IN ('converted','sent'))
    OR (state='received' AND EXISTS(SELECT 1 FROM money_lab_outcomes o WHERE o.quote_id=q.id AND o.stage='received' AND o.outcome='returned'))
    ORDER BY accepted_at LIMIT 100`);
  for(const row of rows.rows) await advance(row.id);
}
