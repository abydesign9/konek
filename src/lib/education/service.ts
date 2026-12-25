import {randomBytes,createHash,randomUUID} from "node:crypto";
import {withTransaction,query} from "@/lib/db";
import {newOrdersAllowed,requireSimulation} from "@/lib/security/programmes";
import {currentSchool,invoice,schools} from "@/vendors/education/directory";

export class EducationError extends Error {}
function check(ok:unknown,message="Request unavailable"):asserts ok{
 if(!ok)throw new EducationError(message);
}
type Body=Record<string,unknown>;
export const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
export const open=()=>newOrdersAllowed()&&process.env.KONEK_EDUCATION_DISABLED!=="true";
const referralAllowed=()=>open()&&process.env.KONEK_EDUCATION_LEGAL_FIXTURE==="true"&&process.env.KONEK_EDUCATION_PARTNER_FIXTURE==="true";
const active="(state IN ('initiated','received','delivered','allocated') OR (state IN ('invited','pledged') AND NOT revoked AND expires>clock_timestamp()))";
const accessible="NOT revoked AND state NOT IN ('blocked','declined','revoked') AND expires>clock_timestamp()";
export async function preview(token:string){
 requireSimulation();
 check(/^[a-f0-9]{64}$/.test(token));
 const row=(await query(`SELECT s.amount,s.state,s.expires,o.school,o.currency FROM education_shares s
 JOIN education_obligations o ON o.id=s.obligation WHERE token_hash=$1 AND ${accessible}`,[hash(token)])).rows[0];
 check(row);
 return {...row,payee:schools.find(s=>s.id===row.school)?.name,school:undefined};
}
export async function dashboard(actor:string){
 requireSimulation();
 const items=(await query(`SELECT o.id,o.school,o.purpose,o.reference,o.total,o.currency,
 coalesce((SELECT json_agg(json_build_object('id',id,'amount',amount,'state',state,'revoked',revoked,'expires',expires,
 'family',family,'returned',returned,'refund',refund_id IS NOT NULL,'reserved',${active},'reminders',reminders,'self',payer=$1) ORDER BY created_at)
 FROM education_shares WHERE obligation=o.id),'[]') AS shares
 FROM education_obligations o WHERE o.student=$1 ORDER BY created_at DESC`,[actor])).rows;
 const incoming=(await query(`SELECT s.id,s.state,s.amount,s.family,s.reminders,s.expires,s.request_id,s.exact_ngn,s.valid_until,s.returned,s.refund_id,s.fx_ngn,
 o.school,o.currency,(SELECT max(created_at) FROM education_log WHERE subject=s.id AND action='reminder') AS reminded
 FROM education_shares s JOIN education_obligations o ON o.id=s.obligation
 WHERE payer=$1 AND ((${accessible}) OR s.state IN ('initiated','received','delivered','allocated','failed')) ORDER BY s.created_at DESC`,[actor])).rows;
 const consent=(await query("SELECT agreed FROM education_consent WHERE student=$1",[actor])).rows[0]?.agreed===true;
 const modes=(await query("SELECT service FROM service_controls WHERE service IN ('education','education_referrals') AND mode='internal'")).rows.map(r=>r.service);
 const referred=!!(await query("SELECT 1 FROM education_referrals WHERE student=$1 AND withdrawn_at IS NULL",[actor])).rowCount;
 const agents=(await query(`SELECT a.company,a.obligation,b.legal_name,a.state,o.reference FROM commerce_agent_access a JOIN business_accounts b ON b.id=a.company
 JOIN education_obligations o ON o.id=a.obligation WHERE o.student=$1 AND a.expires>now() AND a.state<>'revoked'`,[actor])).rows;
 return {agents,items,incoming,consent,referred,canRefer:referralAllowed()&&modes.includes("education_referrals"),enabled:open()&&modes.includes("education"),directory:schools.map(s=>currentSchool(s.id)?s:{...s,links:[],source:"",method:"Expired"})};
}
export async function education(actor:string,b:Body,key:string):Promise<{id:string;token?:string;replay?:boolean}>{
 requireSimulation();
 const action=String(b.action);
 check(/^[a-zA-Z0-9_-]{8,120}$/.test(key),"Missing request key");
 const eventKey=actor+":"+key, fingerprint=hash(JSON.stringify(b));
 return withTransaction(async c=>{
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[eventKey]);
  const prior=(await c.query("SELECT * FROM education_log WHERE event_key=$1",[eventKey])).rows[0];
  if(prior){
   check(prior.fingerprint===fingerprint,"Request key already used");
   return {id:prior.subject,replay:true};
  }
  const user=(await c.query("SELECT identity_tier(u) AS tier FROM users u WHERE id=$1 AND status='active' FOR SHARE",[actor])).rows[0];
  check(user);
  if(["create","invite","pledge","quote","initiate","refer","consent","remind"].includes(action)){
   const service=action==="refer"?"education_referrals":"education";
   check(open()&&(await c.query("SELECT 1 FROM service_controls WHERE service=$1 AND mode='internal' FOR SHARE",[service])).rowCount,"Education payments are paused");
   check(user.tier>=2,"Verify your identity first");
  }
  async function done(id:string,token?:string){
   await c.query("INSERT INTO education_log(actor,subject,action,event_key,fingerprint) VALUES($1,$2,$3,$4,$5)",[actor,id,action,eventKey,fingerprint]);
   return {id,token};
  }
  if(action==="agentAllow"||action==="agentRevoke"){
   const allowed=action==="agentAllow";
   check(!allowed||open()&&user.tier>=2);
   const grant=(await c.query(`UPDATE commerce_agent_access a SET state=$4 FROM education_obligations o WHERE o.id=a.obligation
    AND a.company::text=$1 AND a.obligation::text=$2 AND o.student=$3 AND a.expires>now() AND a.state<>'revoked' RETURNING a.obligation`,[b.company,b.id,actor,allowed?"approved":"revoked"])).rows[0];
   check(grant);return done(grant.obligation);
  }
  if(action==="refer"){
   check(referralAllowed()&&(await c.query("SELECT 1 FROM education_consent WHERE student=$1 AND agreed FOR UPDATE",[actor])).rowCount,"Referral unavailable");
   const ref=(await c.query("INSERT INTO education_referrals(student) VALUES($1) ON CONFLICT DO NOTHING RETURNING id",[actor])).rows[0];
   check(ref,"Referral already recorded");
   return done(ref.id);
  }
  if(action==="consent"||action==="withdraw"){
   check(action==="withdraw"||b.agreed===true,"Consent is required");
   await c.query("INSERT INTO education_consent(student,agreed) VALUES($1,$2) ON CONFLICT(student) DO UPDATE SET agreed=excluded.agreed,updated_at=now()",[actor,action==="consent"]);
   if(action==="withdraw")await c.query("UPDATE education_referrals SET withdrawn_at=now() WHERE student=$1 AND withdrawn_at IS NULL",[actor]);
   return done(actor);
  }
  if(action==="create"){
   const school=currentSchool(String(b.school)),bill=invoice(String(b.purpose));
   check(school&&bill&&b.reference===bill.reference&&b.currency===school.currency&&b.total===bill.total,"Check the current invoice and currency");
   const r=(await c.query(`INSERT INTO education_obligations(student,school,purpose,reference,currency,total) VALUES($1,$2,$3,$4,$5,$6)
    ON CONFLICT DO NOTHING RETURNING id`,[actor,school.id,b.purpose,b.reference,b.currency,b.total])).rows[0];
   check(r,"Invoice already saved");
   return done(r.id);
  }
  const o=(await c.query(`SELECT * FROM education_obligations WHERE id::text=CASE WHEN $2 THEN $1 ELSE
   (SELECT obligation::text FROM education_shares WHERE id::text=$1) END FOR UPDATE`,[b.id,action==="invite"])).rows[0];
  check(o);
  const school=currentSchool(o.school);
  if(action==="invite"){
   check(b.self===true||typeof b.email==="string"&&b.email.length<=254,"Check the sponsor account");
   check(o.student===actor&&school&&typeof b.amount==="number"&&Number.isSafeInteger(b.amount)&&b.amount>0,"Check your school and amount");
   const payer=b.self===true?actor:(await c.query("SELECT id FROM users WHERE lower(email)=lower($1) AND status='active' AND id<>$2",[b.email,actor])).rows[0]?.id;
   check(payer,"Choose an eligible sponsor");
   await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[actor+":"+payer]);
   check(!(await c.query("SELECT 1 FROM education_blocks WHERE student=$1 AND payer=$2",[actor,payer])).rowCount);
   const held=Number((await c.query(`SELECT coalesce(sum(amount),0) AS n FROM education_shares WHERE obligation=$1 AND ${active}`,[o.id])).rows[0].n);
   check(school.split||b.amount===Number(o.total),"This school requires a single payer");
   check(held+b.amount<=Number(o.total),"This would exceed the invoice");
   const token=randomBytes(32).toString("hex");
   const r=(await c.query(`INSERT INTO education_shares(obligation,payer,amount,token_hash,expires,family)
    VALUES($1,$2,$3,$4,now()+interval '7 days',$5) RETURNING id`,[o.id,payer,b.amount,hash(token),b.family===true])).rows[0];
   return done(r.id,payer===actor?undefined:token);
  }
  const s=(await c.query(`SELECT *,(${accessible}) AS visible FROM education_shares WHERE id::text=$1 FOR UPDATE`,[b.id])).rows[0];
  check(s);
  const payer=s.payer===actor,early=["invited","pledged"].includes(s.state);
  const update=async(sql:string,params:unknown[]=[])=>c.query("UPDATE education_shares SET "+sql+" WHERE id=$1",[s.id,...params]);
  if(action==="revoke"){
   check(o.student===actor);
   await update("revoked=true,reminders=false,state=CASE WHEN state IN ('invited','pledged') THEN 'revoked' ELSE state END");
  }else if(action==="refund"){
   check(payer&&["delivered","allocated"].includes(s.state)&&!s.refund_id,"Check the original payment and refund status");
   await update("refund_id=uuid_generate_v4()");
  }else{
   check(payer&&early&&s.visible);
   if(action==="block"){
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[o.student+":"+actor]);
    await c.query("INSERT INTO education_blocks VALUES($1,$2) ON CONFLICT DO NOTHING",[o.student,actor]);
    await c.query(`UPDATE education_shares SET state='blocked',revoked=true,reminders=false WHERE payer=$1 AND state IN ('pledged','invited')
      AND obligation IN (SELECT id FROM education_obligations WHERE student=$2)`,[actor,o.student]);
   }else if(action==="decline")await update("state='declined',revoked=true,reminders=false");
   else if(action==="remind"||action==="cancel")await update("reminders=$2,next_reminder=now()+interval '1 day'",[action==="remind"]);
   else{
    check(school&&invoice(o.purpose)?.total===Number(o.total)&&invoice(o.purpose)?.reference===o.reference&&school.currency===o.currency,"School instructions expired");
    if(action==="pledge"){
     check(s.state==="invited");
     await update("state='pledged'");
    }else if(action==="quote"){
     check(s.state==="pledged"&&b.method===school.method,"Check the approved method");
     check(!s.valid_until||new Date(s.valid_until).getTime()<=Date.now(),"Use the existing request");
     await update("request_id=$2,exact_ngn=$3,valid_until=clock_timestamp()+interval '15 minutes'",[randomUUID(),Number(s.amount)*school.rate]);
    }else if(action==="initiate"){
     check(s.state==="pledged"&&s.request_id&&b.request===s.request_id&&b.ngn===Number(s.exact_ngn)&&b.ngn===Number(s.amount)*school.rate&&b.currency==="NGN"&&b.method===school.method,"Review the exact NGN instructions");
     check((await c.query(`UPDATE education_shares SET state='initiated',initiated_at=clock_timestamp(),reminders=false
       WHERE id=$1 AND valid_until>clock_timestamp() AND expires>clock_timestamp()`,[s.id])).rowCount,"Quote expired");
    }else throw new EducationError("Unsupported action");
   }
  }
  return done(s.id);
 });
}
