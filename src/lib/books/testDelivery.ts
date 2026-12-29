import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import type {Pool} from "pg";
import {uuid,type Data} from "./inputs";
import {check} from "./math";
import {syntheticBooks} from "./synthetic";

type DB=Pick<Pool,"query">;
export type Inbox={version:number;enabled:boolean;events:{event:string;subscription:number;attempt:number;outcome:string;created_at:string}[]};
export async function testInbox(db:DB,company:string):Promise<Inbox>{
 const current=(await db.query("SELECT version,enabled FROM business_books.test_subscriptions WHERE company=$1 ORDER BY version DESC LIMIT 1",[company])).rows[0];
 const events=(await db.query("SELECT event,subscription,attempt,outcome,created_at FROM business_books.test_deliveries WHERE company=$1 ORDER BY created_at DESC LIMIT 30",[company])).rows;
 return {version:current?.version??0,enabled:current?.enabled===true,events};
}
// Fixtures exercise the exact signed bytes in process. No HTTP or persisted secret.
function signature(key:Buffer,body:string,stamp:number){
 return createHmac("sha256",key).update(String(stamp)+".").update(body).digest();
}
export function verifyFixture(key:Buffer,body:string,stamp:number,mac:Buffer,now:number){
 return Number.isSafeInteger(stamp)&&Math.abs(now-stamp)<=300000&&mac.length===32&&timingSafeEqual(mac,signature(key,body,stamp));
}
export async function enqueueTest(db:DB,company:string,event:string){
 await db.query(`INSERT INTO business_books.test_deliveries(company,event,subscription,attempt,outcome)
   SELECT $1,$2,version,1,'queued' FROM (SELECT version,enabled FROM business_books.test_subscriptions
     WHERE company=$1 ORDER BY version DESC LIMIT 1) s WHERE enabled`,[company,event]);
}
// The Books command holds the workspace lock and has rechecked the owner's authority.
export async function deliverTest(db:DB,company:string,actor:string,input:Data){
 check(await syntheticBooks(db),"Test workspace required.",403);
 const inbox=await testInbox(db,company);
 check(input.version===inbox.version,"Refresh your subscription.",409);
 if(input.action==="testSubscription"){
   check(typeof input.enabled==="boolean"&&input.enabled!==inbox.enabled,"Refresh your subscription.",409);
   await db.query("INSERT INTO business_books.test_subscriptions(company,version,enabled,actor) VALUES($1,$2,$3,$4)",[company,inbox.version+1,input.enabled,actor]);
   return;
 }
 check(inbox.enabled&&uuid(input.event)&&(input.scenario==="receive"||input.scenario==="fail"),"Choose a queued delivery.");
 const row=(await db.query(`SELECT d.attempt,d.outcome,d.subscription,r.outcome AS payment FROM business_books.test_deliveries d
  JOIN business_books.plan_rehearsals r ON r.company=d.company AND r.request=d.event
  WHERE d.company=$1 AND d.event=$2 ORDER BY d.attempt DESC LIMIT 1`,[company,input.event])).rows[0];
 check(row&&row.subscription===inbox.version&&row.attempt===input.attempt&&row.attempt<3&&row.outcome!=="received","Delivery unavailable. Refresh history.",409);

 const body=JSON.stringify({id:input.event,type:"plan.payment",workspace:company,outcome:row.payment});
 const key=randomBytes(32),stamp=Date.now();
 const mac=signature(key,body,stamp);
 check(verifyFixture(key,body,stamp,mac,Date.now()),"Signature check failed.",403);
 await db.query("INSERT INTO business_books.test_deliveries(company,event,subscription,attempt,outcome) VALUES($1,$2,$3,$4,$5)",
  [company,input.event,inbox.version,row.attempt+1,input.scenario==="receive"?"received":"failed"]);
}
