import {withTransaction,query} from "@/lib/db";
import {requireSimulation,simulationAllowed} from "@/lib/security/programmes";
import {EducationError,hash} from "./service";

type Evidence={event:string;request:string;payer:string;school:string;reference:string;amount:number;ngn:number;
 source:"provider"|"school";stage:"received"|"delivered"|"allocated"|"failed"|"refund";
 refund?:string;returned?:number;fx?:number};
// Only for trusted synthetic reports. A customer cannot post a status or upload proof here.
export async function applyReport(e:Evidence){
 requireSimulation();
 return withTransaction(async c=>{
  const key="report:"+e.event,fingerprint=hash(JSON.stringify(e));
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[key]);
  const prior=(await c.query("SELECT fingerprint FROM education_log WHERE event_key=$1",[key])).rows[0];
  if(prior){
   if(prior.fingerprint!==fingerprint)throw new EducationError("Conflicting report");
   return;
  }
  const s=(await c.query(`SELECT s.*,o.school,o.reference FROM education_shares s JOIN education_obligations o ON o.id=s.obligation
   WHERE request_id::text=$1 FOR UPDATE OF s`,[e.request])).rows[0];
  if(!s||!e.event||!s.initiated_at||s.payer!==e.payer||s.reference!==e.reference||s.school!==e.school||Number(s.amount)!==e.amount||Number(s.exact_ngn)!==e.ngn)
   throw new EducationError("Report mismatch");
  if(e.stage==="refund"){
   if(e.source!=="school"||!s.refund_id||s.refund_id!==e.refund||!Number.isSafeInteger(e.returned)||!Number.isSafeInteger(e.fx)||
    Number(e.returned)<=Number(s.returned)||Number(e.returned)>e.amount)throw new EducationError("Check refund evidence");
   // Reports carry cumulative original-payer returns and confirmed NGN differences.
   await c.query("UPDATE education_shares SET returned=$2,fx_ngn=$3 WHERE id=$1",[s.id,e.returned,e.fx]);
  }else{
   const next={received:"initiated",delivered:"received",allocated:"delivered",failed:"initiated"}[e.stage];
   if(next!==s.state||e.source!==(e.stage==="allocated"?"school":"provider")||Number(s.returned)>0)throw new EducationError("Check report sequence");
   await c.query("UPDATE education_shares SET state=$2 WHERE id=$1",[s.id,e.stage]);
  }
  await c.query("INSERT INTO education_log(subject,action,event_key,fingerprint) VALUES($1,$2,$3,$4)",[s.id,e.stage,key,fingerprint]);
 });
}
export async function remindSponsors(){
 if(!simulationAllowed())return;
 await query(`WITH due AS (UPDATE education_shares SET next_reminder=now()+interval '1 day'
 WHERE reminders AND NOT revoked AND state IN ('pledged','invited') AND expires>now() AND next_reminder<=now() RETURNING id)
 INSERT INTO education_log(subject,action) SELECT id,'reminder' FROM due`);
}
export async function educationCases(admin:string){
 if(!simulationAllowed())return [];
 return (await query(`SELECT request_id,state,refund_id,initiated_at FROM education_shares
 WHERE (state IN ('initiated','received','delivered') OR (refund_id IS NOT NULL AND returned<amount))
 AND EXISTS(SELECT 1 FROM admin_users a JOIN admin_role_permissions r ON r.role_name=a.role
 JOIN users u ON lower(u.email)=lower(a.email) WHERE a.id=$1 AND a.active AND u.status='active' AND r.permission_key='refunds.issue')
 ORDER BY initiated_at LIMIT 50`,[admin])).rows;
}
