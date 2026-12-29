import {testInbox,enqueueTest} from "./testDelivery";
import {catalogue} from "./trialTerms";
import type {Pool} from "pg";
import {check} from "./math";
import {developmentAdapter} from "@/lib/payments/development";
import {uuid,data} from "./inputs";
import {syntheticBooks} from "./synthetic";
type DB=Pick<Pool,"query">;

export async function currentAccess(db:DB,company:string){
  return (await db.query(`SELECT s.version,s.expires_at,
    o.terms->'records' AS records,o.terms->'invoiceReports' AS reports,o.terms->'independentOnly' AS independent,
    CASE WHEN s.expires_at+make_interval(days=>coalesce((o.terms->>'graceDays')::int,0))>now() AND k.status='active' AND k.mode='sandbox'
    AND k.business_account_id=s.company AND k.created_by=b.owner_user_id
    THEN s.credential END AS credential
    FROM business_books.sandbox_access s JOIN business_accounts b ON b.id=s.company
    LEFT JOIN business_api_keys k ON k.id=s.credential
    LEFT JOIN business_books.trial_periods p ON p.company=s.company AND p.version=s.version
    LEFT JOIN business_books.trial_offers o ON o.company=p.company AND o.revision=p.revision
    WHERE s.company=$1 ORDER BY s.version DESC LIMIT 1`,[company])).rows[0]??{version:0,credential:null,expires_at:null};
}
export async function planView(db:DB,company:string,actor:string){
  const keys=(await db.query(`SELECT id,label FROM business_api_keys WHERE business_account_id=$1
    AND created_by=$2 AND status='active' AND mode='sandbox' ORDER BY created_at DESC LIMIT 50`,[company,actor])).rows;
  return {...await currentAccess(db,company),keys,inbox:await testInbox(db,company),catalogue:await catalogue(db,company)};
}
// Called only after access() locks the workspace config. Operation and audit
// records are committed by the enclosing Books command in this same transaction.
export async function changeAccess(db:DB,company:string,actor:string,version:unknown,credential:unknown,revision:unknown,cadence:unknown,request:string,payment:unknown,acceptedRecords?:unknown){
  check(await syntheticBooks(db),"Sandbox access is unavailable.",403);
  const latest=await currentAccess(db,company);
  check(version===latest.version,"Plan changed. Refresh before continuing.",409);
  if(credential===null)check(latest.credential,"Access is already inactive.",409);
  else{
    check(uuid(credential)&&(!latest.credential||(latest.credential===credential&&payment!==undefined)),
      "Keep the active key when changing a plan.",409);
    check((await db.query(`SELECT 1 FROM business_api_keys WHERE id=$1 AND business_account_id=$2
      AND created_by=$3 AND mode='sandbox' AND status='active' FOR SHARE`,[credential,company,actor])).rowCount,
      "Choose a current sandbox key for this business.",403);
  }
  const plans=await catalogue(db,company);
  const offer=plans.offers.find(x=>x.revision===revision);
  let days=30;
  if(payment!==undefined)check(credential&&offer&&cadence!=="trial","Choose an approved paid period.");
  if(credential!==null&&(plans.offers.length||revision!==undefined||cadence!==undefined)){
    check(offer,"Select an approved current offer.",409);
    const fields=offer.terms.records??[];
    if(fields.length||acceptedRecords!==undefined)
      check(Array.isArray(acceptedRecords)&&fields.length===acceptedRecords.length&&fields.every((field,i)=>field===acceptedRecords[i]),
        "Confirm the requested record access.",409);
    check(cadence==="trial"||cadence==="monthly"||cadence==="annual","Choose a billing period.");
    check(cadence!=="trial"||!plans.usedTrial,"This workspace already used its trial.",409);
    if(cadence!=="trial"){
      const input=data(payment);
      const amount=cadence==="annual"?offer.terms.annual:offer.terms.monthly;
      check(amount===input.expected&&(input.currency===undefined?"NGN":input.currency)===(offer.terms.currency??"NGN"),"Price changed. Review the offer.",409);
      check(input.method==="card"||input.method==="wallet","Choose a test card or test wallet.");
      const adapter=developmentAdapter(input.method);
      const outcome=adapter.start(input.scenario);
      await db.query(`INSERT INTO business_books.plan_rehearsals
        (company,request,revision,cadence,amount,method,outcome,period_version)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[company,request,revision,cadence,amount,adapter.method,outcome,
          outcome==="confirmed"?latest.version+1:null]);
      await enqueueTest(db,company,request);
      if(outcome!=="confirmed")return;
    }
    days=cadence==="trial"?offer.terms.trialDays:cadence==="annual"?365:30;
  }
  await db.query(`INSERT INTO business_books.sandbox_access(company,version,actor,credential,expires_at)
    VALUES($1,$2,$3,$4,CASE WHEN $4::uuid IS NOT NULL THEN now()+make_interval(days=>$5) END)`,
    [company,latest.version+1,actor,credential,days]);
  if(credential!==null&&offer?.terms.independentOnly){
    // A later cancellation or key expiry must never silently restore self-approval.
    await db.query(`UPDATE business_books.config SET preferences=jsonb_set(coalesce(preferences,'{}'::jsonb),
      '{approval}',to_jsonb('Independent'::text)) WHERE company=$1`,[company]);
  }
  if(credential!==null&&offer)await db.query(
    "INSERT INTO business_books.trial_periods(company,version,revision,cadence) VALUES($1,$2,$3,$4)",
    [company,latest.version+1,offer.revision,cadence]);
}
