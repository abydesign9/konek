import type {Pool} from "pg";
import {check,integer,currencies} from "./math";
import {data,text} from "./inputs";
import {recordScopes,type RecordScope} from "./model";
import {syntheticBooks} from "./synthetic";

type DB=Pick<Pool,"query">;
const metrics=["customers","products","branches","invoices","employees","users"] as const;
type Limits=Partial<Record<typeof metrics[number],number>>;
export type Terms={records?:RecordScope[];invoiceReports?:boolean;independentOnly?:boolean;currency?:string;limits?:Limits;name:string;monthly:number;annual:number;trialDays:number;graceDays:number;requests:number};
export type Offer={revision:number;terms:Terms;approved:boolean|null};
export type Period={version:number;cadence:string;terms:Terms;requests:number;expires_at:string;state:string};
export type TestInvoice={currency:string;request:string;name:string;cadence:string;amount:number;method:string;outcome:string;created_at:string};
export type Catalogue={usage:Limits;invoices:TestInvoice[];offers:Offer[];history:Period[];usedTrial:boolean;revision:number};

export async function catalogue(db:DB,company:string,staff=false):Promise<Catalogue>{
 const offers=(await db.query(`SELECT DISTINCT ON (o.terms->>'name') o.revision,o.terms,d.approved
  FROM business_books.trial_offers o JOIN business_books.trial_decisions d USING(company,revision)
  WHERE o.company=$1 AND d.approved ORDER BY o.terms->>'name',o.revision DESC`,[company])).rows;
 const last=(await db.query(`SELECT o.revision,o.terms,d.approved FROM business_books.trial_offers o
  LEFT JOIN business_books.trial_decisions d USING(company,revision) WHERE company=$1 ORDER BY revision DESC LIMIT 1`,[company])).rows[0];
 if(staff&&last?.approved===null)offers.unshift(last);
 const history=(await db.query(`SELECT p.version,p.cadence,o.terms,s.expires_at,coalesce(u.requests,0) requests,
  CASE WHEN EXISTS(SELECT 1 FROM business_books.sandbox_access newer WHERE newer.company=p.company AND newer.version>p.version)
    THEN 'ended' WHEN k.status IS DISTINCT FROM 'active' THEN 'revoked'
    WHEN s.expires_at>now() THEN 'active'
    WHEN s.expires_at+make_interval(days=>(o.terms->>'graceDays')::int)>now() THEN 'grace' ELSE 'expired' END state
  FROM business_books.trial_periods p JOIN business_books.trial_offers o USING(company,revision)
  JOIN business_books.sandbox_access s USING(company,version) LEFT JOIN business_books.trial_usage u USING(company,version)
  LEFT JOIN business_api_keys k ON k.id=s.credential WHERE p.company=$1 ORDER BY version DESC LIMIT 24`,[company])).rows;
 const usedTrial=!!(await db.query("SELECT 1 FROM business_books.trial_periods WHERE company=$1 AND cadence='trial'",[company])).rowCount;
 const invoices=staff?[]:(await db.query(`SELECT r.request,coalesce(o.terms->>'currency','NGN') AS currency,o.terms->>'name' AS name,r.cadence,r.amount::float8 AS amount,
   r.method,r.outcome,r.created_at FROM business_books.plan_rehearsals r JOIN business_books.trial_offers o USING(company,revision)
   WHERE r.company=$1 ORDER BY r.created_at DESC,r.request LIMIT 24`,[company])).rows;
 const usage:Limits={};
 if(!staff&&history[0]?.terms.limits&&["active","grace"].includes(history[0].state)){
   const rows=await db.query(`SELECT metric,business_books.test_plan_usage(company,metric,created_at)::integer AS used
     FROM business_books.sandbox_access CROSS JOIN unnest($3::text[]) AS metric WHERE company=$1 AND version=$2`,
      [company,history[0].version,Object.keys(history[0].terms.limits)]);
   for(const row of rows.rows)usage[row.metric as keyof Limits]=row.used;
 }
 return {usage,offers,history,invoices,usedTrial,revision:staff?last?.revision??0:0};
}

// Called under the same config row lock and staff permissions as manageBooks.
export async function decideOffer(db:DB,company:string,staff:string,input:unknown,reason:string){
 check(await syntheticBooks(db),"Test workspaces only.",403);
 const b=data(input);
 const last=(await db.query(`SELECT o.revision,o.proposed_by,d.approved FROM business_books.trial_offers o
   LEFT JOIN business_books.trial_decisions d USING(company,revision) WHERE company=$1 ORDER BY revision DESC LIMIT 1`,[company])).rows[0];
 check(b.revision===(last?.revision??0),"Plan changed. Reload before reviewing.",409);
 const revision=Number(b.revision)+(b.action==="propose"?1:0);
 if(b.action==="propose"){
  check(last?.approved!==null,"Review the current proposal first.",409);
  const t=data(b.terms);
  const terms:Terms={name:text(t.name,32,true),monthly:integer(t.monthly),annual:integer(t.annual),
   trialDays:integer(t.trialDays,90,1),graceDays:integer(t.graceDays,30),requests:integer(t.requests,1000000,1)};
  for(const field of ["invoiceReports","independentOnly"] as const){
   const flag=t[field];
   if(flag!==undefined){
    check(typeof flag==="boolean","Invalid plan capability.");
    terms[field]=flag;
   }
  }
  if(t.records!==undefined){
   const fields=t.records;
   check(Array.isArray(fields)&&fields.length<=recordScopes.length&&new Set(fields).size===fields.length&&
     fields.every(field=>recordScopes.includes(field)),"Invalid API scopes.");
   terms.records=recordScopes.filter(field=>fields.includes(field));
  }
  if(t.currency!==undefined){
   check(typeof t.currency==="string"&&currencies.includes(t.currency),"Unsupported billing currency.");
   terms.currency=t.currency;
  }
  if(t.limits!==undefined){
   const limits=data(t.limits);
   check(Object.keys(limits).every(key=>metrics.some(metric=>metric===key)),"Unknown plan limit.");
   terms.limits={};
   for(const metric of metrics)if(limits[metric]!==undefined)terms.limits[metric]=integer(limits[metric],1000000,1);
  }
  check(["Free","Starter","Growth","Business","Enterprise"].includes(terms.name));
  check(terms.name!=="Free"||(!terms.monthly&&!terms.annual),"Free plans must have zero charges.");
  await db.query("INSERT INTO business_books.trial_offers(company,revision,proposed_by,terms) VALUES($1,$2,$3,$4)",[company,revision,staff,terms]);
 }else{
  check(b.action==="approve"||b.action==="reject");
  check(last?.approved===null&&last.proposed_by!==staff,"Use another authorised reviewer.",403);
  await db.query("INSERT INTO business_books.trial_decisions(company,revision,reviewer,approved) VALUES($1,$2,$3,$4)",[company,revision,staff,b.action==="approve"]);
 }
 await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'books_trial_terms','business_account',$2,$3)",[staff,company,{revision,action:b.action,reason}]);
}

// Lock held by the caller. Trial usage is charged to the period, never to a key or a wallet.
export async function admitInvoiceRead(db:DB,company:string,version:number){
 const row=(await db.query(`SELECT (o.terms->>'requests')::int AS cap FROM business_books.trial_periods p
   JOIN business_books.trial_offers o USING(company,revision) WHERE company=$1 AND version=$2`,[company,version])).rows[0];
 if(!row)return true; // pre-existing grants
 return !!(await db.query(`INSERT INTO business_books.trial_usage AS u(company,version,requests)
  VALUES($1,$2,1) ON CONFLICT(company,version) DO UPDATE SET requests=u.requests+1 WHERE u.requests<$3 RETURNING requests`,[company,version,row.cap])).rowCount;
}
