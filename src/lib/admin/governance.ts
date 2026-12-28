import type {Client} from "@/lib/commerce/access";
import {ensure,label,positive} from "@/lib/commerce/rules";
import {requireSimulation} from "@/lib/security/programmes";
import {policy} from "@/lib/commerce/policy";
type Body=Record<string,unknown>;
type Audit=(id:string,before:unknown,after:unknown,reason:string)=>Promise<void>;
export const permissions:Record<string,string>={support:"support.reply",risk:"fraud.review",finance:"reconciliation.view",partners:"vendors.manage",controls:"release.pause"};
export async function allowed(c:Client,id:string){
 const a=await c.query(`SELECT p.permission_key,u.id FROM admin_users a JOIN users u ON lower(a.email)=lower(u.email)
 JOIN admin_role_permissions p ON a.role=p.role_name WHERE a.id=$1 AND a.active AND u.status='active' FOR SHARE OF a,u,p`,[id]);
 return {user:a.rows[0]?.id,grants:a.rows.map(r=>r.permission_key)};
}
export async function govern(c:Client,admin:string,b:Body,log:Audit){
 requireSimulation();
 const {area,action,reason,evidence}=b;
 const actor=await allowed(c,admin);
 ensure(typeof area==="string"&&actor.grants.includes(permissions[area])&&label(reason)&&label(evidence),"Permission, reason and evidence required");
 if(action==="requestRoute"){
  ensure(area==="partners"&&label(b.route)&&["suspend","alternative"].includes(String(b.kind)));
  const row=(await c.query("INSERT INTO ops_route_requests(route,kind,evidence,actor) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING *",[b.route,b.kind,evidence,admin])).rows[0];
  ensure(row,"Request already open");
  await log(row.id,null,row,reason);return {id:row.id};
 }
 const reviewing=action==="releaseHold"||action==="approvePolicy"||action==="rejectPolicy";
 const risk=action==="restrict"||action==="releaseHold";
 ensure(area===(risk?"risk":"controls"));
 const previous=reviewing?(await c.query(risk?"SELECT * FROM ops_restrictions WHERE id::text=$1 AND released_by IS NULL FOR UPDATE":"SELECT * FROM ops_policies WHERE id::text=$1 AND state='pending' FOR UPDATE",[b.id])).rows[0]:null;
 if(reviewing){
  ensure(previous&&previous.maker!==admin,"Independent reviewer required");
  const maker=await allowed(c,previous.maker);
  ensure(maker.user!==actor.user&&maker.grants.includes(permissions[area]),"Original grant no longer current");
 }
 const company=reviewing?previous.company:b.company;
 ensure(typeof company==="string"&&(await c.query("SELECT 1 FROM business_accounts WHERE id::text=$1 FOR SHARE",[company])).rowCount,"Unknown company");
 await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["scope:"+company]);
 let row;
 if(action==="restrict"){
  ensure(["ownership","sanctions","identity","velocity","limits"].includes(String(b.category))&&["invoices","payroll","all"].includes(String(b.restriction)));
  ensure(positive(b.hours)&&b.hours<=720,"Review within 1–720 hours");
  row=(await c.query(`INSERT INTO ops_restrictions(company,category,restriction,evidence,review_at,maker)
   VALUES($1,$2,$3,$4,now()+$5::int*interval '1 hour',$6) ON CONFLICT DO NOTHING RETURNING *`,[company,b.category,b.restriction,evidence,b.hours,admin])).rows[0];
 }else if(action==="releaseHold"){
  row=(await c.query("UPDATE ops_restrictions SET released_by=$2 WHERE id=$1 RETURNING *",[previous.id,admin])).rows[0];
 }else if(action==="proposePolicy"){
  ensure((b.service==="payroll"||b.service==="invoices")&&b.cohort==="internal"&&label(b.notice)&&positive(b.ceiling)&&typeof b.enabled==="boolean");
  ensure(b.fee===0||b.service==="payroll"&&positive(b.fee)&&b.fee<=100000,"Check fee in minor units");
  const minimum=b.minimum??0;
  ensure((minimum===0||positive(minimum))&&Number(minimum)<=Number(b.fee),"Fee must cover the minimum");
  const effective=b.effective?String(b.effective):null;
  if(effective)ensure(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00.000Z$/.test(effective)&&Number.isFinite(Date.parse(effective))&&new Date(effective).toISOString()===effective&&Date.parse(effective)>Date.now(),"Choose a future effective time");
  const current=await policy(c,company,b.service);
  const latest=(await c.query("SELECT max(version) v FROM ops_policies WHERE company=$1 AND service=$2 AND state='approved'",[company,b.service])).rows[0];
  ensure(Number(latest.v??0)===current.version,"A future version is already approved");
  ensure(b.base===current.version,"Refresh the current programme version");
  const route=b.service==="payroll"?"NGN-fixture":"USD-fixture";
  row=(await c.query(`INSERT INTO ops_policies(company,service,route,cohort,version,ceiling,fee,enabled,notice,maker)
   SELECT $1,$2,$3,'internal',coalesce(max(version),0)+1,$4,$5,$6,$7,$8 FROM ops_policies WHERE company=$1 AND service=$2
   ON CONFLICT DO NOTHING RETURNING *`,[company,b.service,route,b.ceiling,b.fee,b.enabled,b.notice,admin])).rows[0];
  if(row)row={...row,minimum,effective};
 }else{
  ensure(action==="approvePolicy"||action==="rejectPolicy");
  ensure(b.version===previous.version,"Stale policy version");
  const proposal=(await c.query("SELECT after_value FROM ops_history WHERE subject=$1 AND action='proposePolicy'",[previous.id])).rows[0]?.after_value;
  if(action==="approvePolicy"&&proposal?.effective)ensure(Date.parse(proposal.effective)>Date.now(),"Scheduled start passed. Reject and propose a new version.");
  row=(await c.query("UPDATE ops_policies SET checker=$2,state=$3 WHERE id=$1 RETURNING *",[previous.id,admin,action==="approvePolicy"?"approved":"rejected"])).rows[0];
 }
 ensure(row,"Duplicate or stale decision");
 await log(row.id,previous,{...row,decisionEvidence:evidence},reason);return {id:row.id};
}
export async function reports(c:Client,area:string,admin:string){
 const holds=area==="risk"?(await c.query("SELECT *,maker<>$1 AS independent FROM ops_restrictions WHERE released_by IS NULL ORDER BY review_at LIMIT 100",[admin])).rows:[];
 const policies=area==="controls"?(await c.query("SELECT p.*,maker<>$1 AS independent,h.after_value->>'effective' AS effective,h.after_value->>'minimum' AS minimum FROM ops_policies p LEFT JOIN ops_history h ON h.subject=p.id AND h.action='proposePolicy' ORDER BY p.created_at DESC LIMIT 100",[admin])).rows:[];
 const requests=["partners","controls"].includes(area)?(await c.query("SELECT id,route,kind,state,created_at FROM ops_route_requests WHERE state='open' ORDER BY created_at LIMIT 100")).rows:[];
 const feeds=["partners","finance"].includes(area)?(await c.query(`SELECT DISTINCT ON(route,currency) *,
  CASE WHEN contract_until<=now() THEN 'expired' WHEN reported_at<now()-interval '1 day' THEN 'stale' ELSE 'current' END AS report_state,
  round(extract(epoch FROM now()-rate_at)/60) AS rate_age_minutes FROM ops_route_reports ORDER BY route,currency,reported_at DESC LIMIT 100`)).rows:[];
 const verified=area==="finance"?Number((await c.query("SELECT count(*) AS n FROM users u WHERE status='active' AND identity_tier(u)>=1")).rows[0].n):null;
 return {holds,policies,requests,feeds,verified};
}
