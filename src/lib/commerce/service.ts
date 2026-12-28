import {syntheticBooks} from "@/lib/books/synthetic";
import {policy as terms} from "./policy";
import {randomBytes,randomUUID} from "node:crypto";
import {withTransaction,query} from "@/lib/db";
import {requireSimulation,simulationAllowed} from "@/lib/security/programmes";
import {verifyPin} from "@/lib/auth/pin";
import {access,gate,digest,wallet,move,type Scope,type Client} from "./access";
import {CommerceError,price,parsePayroll,label,positive,ensure,type Line} from "./rules";

type Input=Record<string,unknown>;
const vendors=(c:Client,company:string)=>c.query("SELECT id,name,bank_code,account_number_last4,account_number_encrypted FROM business_vendors WHERE business_account_id=$1 FOR SHARE",[company]);
const invoiceState="CASE WHEN state IN ('issued','partial') AND due<=now() THEN 'overdue' ELSE state END";
export async function desk(s:Scope){
 return withTransaction(async c=>{
  const {role,name}=await access(c,s),args=[s.company];
  await c.query("INSERT INTO commerce_history(actor,object_id,action) VALUES($1,$2,'workspace_view')",[s.actor,s.company]);
  const invoices=(await c.query(`SELECT id,reference,payee,lines,total,discount,tax,paid,returned,version,due,disputed,${invoiceState} AS state,
   coalesce((SELECT json_agg(json_build_object('id',r.id,'amount',amount,'state',r.state,'journal',journal,'date',r.created_at)) FROM commerce_receipts r WHERE invoice=i.id),'[]') receipts
   FROM commerce_invoices i WHERE company=$1 ORDER BY created_at DESC`,args)).rows;
  const runs=(await c.query(`SELECT id,kind,version,content,total,state,reason,evidence,author=$2 AS mine,
   EXISTS(SELECT 1 FROM commerce_reads WHERE run=b.id AND reviewer=$2 AND version=b.version AND read_at>now()-interval '15 minutes') reviewed,
   coalesce((SELECT json_agg(json_build_object('id',r.row_id,'reference',r.reference,'amount',r.amount,'fee',r.fee,'attempt',a.id,'state',a.state) ORDER BY r.row_id)
   FROM commerce_rows r LEFT JOIN LATERAL (SELECT * FROM commerce_attempts WHERE run=r.run AND row_id=r.row_id ORDER BY created_at DESC LIMIT 1)a ON true WHERE r.run=b.id),'[]') results
   FROM commerce_runs b WHERE company=$1 ORDER BY created_at DESC`,[s.company,s.actor])).rows;
  const accounts=(await vendors(c,s.company)).rows.map(v=>({id:v.id,name:v.name,last:v.account_number_last4}));
  const policy=(await c.query("SELECT ceiling,api_key FROM commerce_policy WHERE company=$1",args)).rows[0];
  const funds=(await c.query("SELECT balance_minor FROM account_balances v JOIN ledger_accounts a ON a.id=v.account_id WHERE a.owner_type='business' AND a.owner_id=$1 AND a.kind='wallet' AND a.currency='NGN'",args)).rows[0];
  return {company:s.company,payroll:await terms(c,s.company,"payroll"),billing:await terms(c,s.company,"invoices"),name,role,invoices,runs,accounts,ceiling:Number(policy?.ceiling??0),available:Number(funds?.balance_minor??0),at:new Date()};
 });
}
async function file(c:Client,company:string,csv:string,kind:string,evidence:string,memo:string){
 ensure(["payroll","contractors"].includes(kind)&&label(evidence));
 const list=(await vendors(c,company)).rows;
 const rules=await terms(c,company,"payroll");
 const parsed=parsePayroll(csv,list.map(v=>v.id),rules.fee);
 ensure(parsed.total<=rules.ceiling,"Batch exceeds programme limit");
 ensure(!parsed.errors.length&&positive(parsed.total),"Check invalid rows or total");
 const rows=parsed.rows.map(r=>{
  const v=list.find(v=>v.id===r.recipient)!;
  return {...r,policy:rules.version,name:v.name,last:v.account_number_last4,binding:digest(JSON.stringify(v))};
 });
 return {rows,total:parsed.total,version:digest(JSON.stringify([csv,kind,evidence,memo,rows]))};
}
export async function command(s:Scope,b:Input,key:string,staffId?:string):Promise<{id:string;token?:string;replay?:boolean;memo?:string}>{
 requireSimulation();
 const {actor,company}=s,action=String(b.action);
 ensure(/^[A-Za-z0-9_-]{8,120}$/.test(key),"Request key required");
 if(["approve","retry","limit","grant"].includes(action))await verifyPin(actor,String(b.pin??""));
 const request=[company,actor,key].join(":"),hash=digest(JSON.stringify({...b,pin:undefined}));
 return withTransaction(async c=>{
  const {role,name}=await access(c,s);
  if(staffId){
   ensure(await syntheticBooks(c)&&["readMemo","approve"].includes(action)&&role==="approver","Test payroll reviewers only");
   ensure((await c.query(`SELECT 1 FROM admin_users a JOIN users u ON u.email=a.email
     JOIN admin_role_permissions p ON p.role_name=a.role
     WHERE a.id=$1 AND a.active AND a.role='super_admin' AND u.id=$2 AND p.permission_key='reconciliation.view'
     FOR SHARE OF a,u,p`,[staffId,actor])).rowCount,"Staff access changed");
   ensure((await c.query("SELECT 1 FROM commerce_runs WHERE company=$1 AND id::text=$2 AND kind='payroll' AND author<>$3",[company,b.id,actor])).rowCount);
  }
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[request]);
  const prior=(await c.query("SELECT * FROM commerce_history WHERE request=$1",[request])).rows[0];
  if(prior){ensure(prior.digest===hash,"Conflicting request");return {id:prior.object_id,replay:true};}
  const done=async(id:string,token?:string)=>{
   await c.query("INSERT INTO commerce_history(actor,object_id,action,request,digest) VALUES($1,$2,$3,$4,$5)",[actor,id,action,request,hash]);
   if(staffId)await c.query(`INSERT INTO ops_history(actor,area,subject,action,reason,after_value)
     VALUES($1,'finance',$2,$3,$4,$5)`,[staffId,id,action==="approve"?"approvePayroll":"reviewPayroll",b.reason||"Review payroll",{version:b.version,reviewer:actor}]);
   return {id,token};
  };
  if(action==="readMemo"){
   ensure(["owner","approver"].includes(role));
   const item=(await c.query(`SELECT m.body,m.fingerprint,r.id,r.version FROM commerce_runs r JOIN commerce_memos m ON m.run=r.id
    WHERE r.company=$1 AND r.id::text=$2 AND r.version=$3 AND r.author<>$4 AND r.state IN ('draft','submitted') FOR SHARE`,[company,b.id,b.version,actor])).rows[0];
   ensure(item&&digest(item.body)===item.fingerprint,"Supporting document unavailable");
   await c.query("INSERT INTO commerce_reads(run,reviewer,version) VALUES($1,$2,$3) ON CONFLICT(run,reviewer) DO UPDATE SET read_at=now(),version=excluded.version",[item.id,actor,item.version]);
   return {...await done(item.id),memo:item.body};
  }
  if(action==="export"){
   ensure(["owner","finance_viewer","finance","approver","preparer"].includes(role));
   return done(company);
  }
  const prepare=["owner","preparer"].includes(role);
  if(action==="limit"){
   ensure(role==="owner"&&positive(b.amount));
   await c.query("INSERT INTO commerce_policy(company,ceiling) VALUES($1,$2) ON CONFLICT(company) DO UPDATE SET ceiling=excluded.ceiling,changed_at=now()",[company,b.amount]);
   return done(company);
  }
  if(action==="grant"){
   ensure(role==="owner");
   if(b.key)ensure((await c.query("SELECT 1 FROM business_api_keys WHERE id::text=$1 AND business_account_id=$2 AND status='active' AND mode='sandbox' FOR SHARE",[b.key,company])).rowCount);
   await c.query("INSERT INTO commerce_policy(company,api_key) VALUES($1,$2) ON CONFLICT(company) DO UPDATE SET api_key=excluded.api_key",[company,b.key||null]);
   return done(company);
  }
  if(action==="draft"){
   await gate(c,company,"invoices");
   ensure(prepare&&label(b.reference)&&typeof b.due==="string"&&Date.parse(b.due)>Date.now()&&b.currency==="USD","Check USD, reference and due date");
   const total=price(b.lines as Line[],Number(b.discount),Number(b.tax));
   ensure(total<=(await terms(c,company,"invoices")).ceiling,"Invoice exceeds route limit");
   const lines=(b.lines as Line[]).map(({name,quantity,unit})=>({name,quantity,unit}));
   const version=digest(JSON.stringify([company,name,b.reference,lines,b.discount,b.tax,b.due]));
   const i=(await c.query(`INSERT INTO commerce_invoices(company,author,payee,reference,lines,discount,tax,total,due,version)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING RETURNING id`,[company,actor,name,b.reference,JSON.stringify(lines),b.discount,b.tax,total,b.due,version])).rows[0];
   ensure(i,"Reference already used");return done(i.id);
  }
  if(["issue","cancel","dispute","rotate"].includes(action)){
   ensure(prepare);
   const i=(await c.query("SELECT * FROM commerce_invoices WHERE id::text=$1 AND company=$2 FOR UPDATE",[b.id,company])).rows[0];
   ensure(i&&i.version===b.version&&i.state!=="cancelled");
   if(action==="dispute"){
    ensure(i.state!=="draft");
    await c.query("UPDATE commerce_invoices SET disputed=true,next_notice=NULL WHERE id=$1",[i.id]);return done(i.id);
   }
   if(action==="cancel"){
    ensure(!Number(i.paid)&&!i.disputed);
    await c.query("UPDATE commerce_invoices SET state='cancelled',token=NULL,next_notice=NULL WHERE id=$1",[i.id]);return done(i.id);
   }
   await gate(c,company,"invoices");
   ensure(!i.disputed&&i.payee===name&&new Date(i.due).getTime()>Date.now()&&(action==="issue"?i.state==="draft":["issued","partial"].includes(i.state)));
   ensure(Number(i.total)<=(await terms(c,company,"invoices")).ceiling,"Check current route limit");
   const token=randomBytes(32).toString("hex");
   await c.query("UPDATE commerce_invoices SET state=CASE WHEN paid>0 THEN 'partial' ELSE 'issued' END,token=$2,next_notice=now()+interval '1 day' WHERE id=$1",[i.id,digest(token)]);
   return done(i.id,token);
  }
  if(action!=="reject")await gate(c,company,"payroll");
  if(action==="batch"){
   ensure(prepare&&typeof b.csv==="string"&&label(b.evidence));
   ensure(typeof b.memo==="string"&&/^[A-Za-z0-9][A-Za-z0-9 .,()_\n-]{11,1999}$/.test(b.memo),"Provide a plain-text supporting memo of 12–2,000 characters");
   const f=await file(c,company,b.csv,String(b.kind),b.evidence,b.memo);
   ensure(f.total===b.total&&f.total<=(await wallet(c,company,"NGN")).available,"Check total and available funds");
   const run=(await c.query("INSERT INTO commerce_runs(company,author,kind,version,content,total,evidence) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id",
    [company,actor,b.kind,f.version,JSON.stringify(f.rows),f.total,b.evidence])).rows[0];
   ensure(run,"File already saved");
   await c.query("INSERT INTO commerce_memos VALUES($1,$2,$3)",[run.id,b.memo,digest(b.memo)]);
   for(const r of f.rows)ensure((await c.query("INSERT INTO commerce_rows(run,company,row_id,reference,amount,fee,beneficiary) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",[run.id,company,r.id,r.reference,r.minor,r.fee,r.recipient])).rowCount,"Reference already used");
   return done(run.id);
  }
  const run=(await c.query("SELECT * FROM commerce_runs WHERE id::text=$1 AND company=$2 FOR UPDATE",[b.id,company])).rows[0];
  ensure(run&&run.version===b.version&&["approver","owner"].includes(role)&&run.author!==actor&&label(b.reason),"Independent review of the exact file and reason required");
  if(action==="reject"){
   ensure(run.state==="draft");
   await c.query("UPDATE commerce_runs SET state='rejected',reviewer=$2,reason=$3 WHERE id=$1",[run.id,actor,b.reason]);
   await c.query("DELETE FROM commerce_rows WHERE run=$1 AND NOT EXISTS(SELECT 1 FROM commerce_attempts WHERE run=$1)",[run.id]);
   return done(run.id);
  }
  ensure((action==="approve"&&run.state==="draft")||(action==="retry"&&run.state==="submitted"));
  const rule=await terms(c,company,"payroll");
  ensure(Number(run.total)<=rule.ceiling&&run.content.every((x:{policy:number;fee:number})=>x.policy===rule.version&&x.fee===rule.fee),"Programme changed. Prepare a new batch");
  ensure((await c.query("SELECT 1 FROM commerce_reads WHERE run=$1 AND reviewer=$2 AND version=$3 AND read_at>clock_timestamp()-interval '15 minutes'",[run.id,actor,run.version])).rowCount,"Review the supporting document first");
  const author=await access(c,{company,actor:run.author});
  ensure(["owner","preparer"].includes(author.role));
  const limit=(await c.query("SELECT ceiling FROM commerce_policy WHERE company=$1 FOR SHARE",[company])).rows[0];
  ensure(limit&&Number(limit.ceiling)>=Number(run.total),"Owner limit required");
  const list=(await vendors(c,company)).rows;
  const funds=await wallet(c,company,"NGN");
  let n=0;
  for(const r of run.content){
   if(action==="retry"&&r.id!==b.row)continue;
   const v=list.find(v=>v.id===r.recipient);
   ensure(v&&digest(JSON.stringify(v))===r.binding,"Recipient changed. Prepare a new file");
   if(action==="retry"){
    const a=(await c.query("SELECT * FROM commerce_attempts WHERE run=$1 AND row_id=$2 ORDER BY created_at DESC LIMIT 1 FOR UPDATE",[run.id,r.id])).rows[0];
    ensure(a?.state==="failed"&&a.id===b.attempt&&a.posting,"Check original attempt");
   }
   n+=r.minor+r.fee;ensure(n<=funds.available,"Insufficient balance");
   const id=randomUUID();
   const reserve=await move(c,company,"wallet","payroll_hold",r.minor+r.fee,"Reserve "+id);
   await c.query("INSERT INTO commerce_attempts(id,run,row_id,reserve) VALUES($1,$2,$3,$4)",[id,run.id,r.id,reserve]);
  }
  ensure(n>0);
  await c.query("UPDATE commerce_runs SET state='submitted',reviewer=$2,reason=$3 WHERE id=$1",[run.id,actor,b.reason]);
  return done(run.id);
 });
}
// Internal synthetic settlement report. Never accept this structure from a web request.
export async function report(id:string,company:string,reference:string,total:number,result:"failed"|"paid"){
 requireSimulation();
 return withTransaction(async c=>{
  const a=(await c.query(`SELECT a.*,r.amount,r.fee FROM commerce_attempts a JOIN commerce_rows r USING(run,row_id)
   WHERE a.id=$1 AND r.company=$2 AND r.reference=$3 FOR UPDATE OF a`,[id,company,reference])).rows[0];
  ensure(a&&total===Number(a.amount)+Number(a.fee)&&["paid","failed"].includes(result));
  if(a.state===result)return;
  ensure(a.state==="unknown","Conflicting outcome");
  const posting=await move(c,company,"payroll_hold",result==="paid"?"payroll_clearing":"wallet",total,result+" "+id);
  await c.query("UPDATE commerce_attempts SET state=$2,posting=$3 WHERE id=$1",[id,result,posting]);
 });
}
export async function checkout(token:string,payment?:{key:string;amount:number;version:string}){
 requireSimulation();
 ensure(/^[a-f0-9]{64}$/.test(token));
 return withTransaction(async c=>{
  const i=(await c.query(`SELECT i.*,b.legal_name FROM commerce_invoices i JOIN business_accounts b ON b.id=i.company
   JOIN users u ON u.id=b.owner_user_id WHERE i.token=$1 AND b.kyb_status='verified' AND u.status='active' AND identity_tier(u)>=2 FOR UPDATE OF i`,[digest(token)])).rows[0];
  ensure(i&&i.payee===i.legal_name,"Link unavailable");
  await c.query("SELECT pg_advisory_xact_lock_shared(hashtextextended($1,0))",["scope:"+i.company]);
  const policy=await terms(c,i.company,"invoices");
  const view={notice:policy.notice,returned:i.returned,payee:i.payee,reference:i.reference,due:i.due,total:i.total,paid:i.paid,state:i.state,version:i.version,currency:"USD"};
  if(!payment){
   const closed=i.disputed||Date.parse(i.due)<=Date.now()||!["issued","partial"].includes(i.state);
   let paused=false;
   if(!closed){
    try{await gate(c,i.company,"invoices");paused=Number(i.total)>policy.ceiling;}
    catch(error){
     if(!(error instanceof CommerceError))throw error;
     paused=true;
    }
   }
   return {...view,closed:closed||paused,paused};
  }
  ensure(positive(payment.amount)&&payment.version===i.version&&/^[a-zA-Z0-9_-]{8,120}$/.test(payment.key));
  const key=digest(token+":"+payment.key);
  const old=(await c.query("SELECT * FROM commerce_receipts WHERE source=$1",[key])).rows[0];
  if(old){ensure(Number(old.amount)===payment.amount,"Conflicting payment");return {...view,receipt:old.id,outcome:old.state};}
  await gate(c,i.company,"invoices");
  ensure(Number(i.total)<=policy.ceiling,"Route limit changed");
  ensure(!i.disputed&&Date.parse(i.due)>Date.now()&&["issued","partial"].includes(i.state),"Invoice closed");
  const id=randomUUID(),paid=Number(i.paid)+payment.amount;
  const review=paid>Number(i.total),state=review?i.state:paid===Number(i.total)?"paid":"partial";
  const journal=review?null:await move(c,i.company,"invoice_clearing","wallet",payment.amount,"Lab receipt "+id,"USD");
  await c.query("INSERT INTO commerce_receipts(id,invoice,source,amount,state,journal) VALUES($1,$2,$3,$4,$5,$6)",[id,i.id,key,payment.amount,review?"review":"settled",journal]);
  await c.query("UPDATE commerce_invoices SET paid=$2,state=$3,disputed=$4,next_notice=CASE WHEN $4 OR $3='paid' THEN NULL ELSE next_notice END WHERE id=$1",[i.id,review?i.paid:paid,state,review]);
  return {...view,state,paid:review?i.paid:String(paid),receipt:id,outcome:review?"review":"settled"};
 });
}
export async function subscribe(token:string,actor:string,enabled:boolean){
 requireSimulation();
 return withTransaction(async c=>{
  const i=(await c.query("SELECT id,company,state,disputed,due FROM commerce_invoices WHERE token=$1 FOR UPDATE",[digest(token)])).rows[0];
  ensure(i,"Invitation unavailable");
  if(enabled){
   await gate(c,i.company,"invoices");
   ensure(!i.disputed&&["partial","issued"].includes(i.state)&&Date.parse(i.due)>Date.now()&&(await c.query("SELECT 1 FROM users WHERE id=$1 AND status='active'",[actor])).rowCount);
   await c.query("INSERT INTO commerce_reminders(invoice,subscriber,token_hash) VALUES($1,$2,$3) ON CONFLICT(invoice,subscriber) DO UPDATE SET token_hash=excluded.token_hash",[i.id,actor,digest(token)]);
  }else await c.query("DELETE FROM commerce_reminders WHERE invoice=$1 AND subscriber=$2",[i.id,actor]);
  await c.query("INSERT INTO commerce_history(actor,object_id,action) VALUES($1,$2,$3)",[actor,i.id,enabled?"reminders_on":"reminders_off"]);
  return {enabled};
 });
}
export async function notices(){
 if(!simulationAllowed())return;
 await query(`WITH due AS (UPDATE commerce_invoices SET next_notice=now()+interval '1 day' WHERE next_notice<=now() AND NOT disputed AND state IN ('issued','partial') AND due>now() RETURNING id,token),
 delivered AS (INSERT INTO notifications(user_id,channel,kind,title,body,sent_at)
 SELECT r.subscriber,'in_app','support','Invoice reminder','A test invoice you follow is due. Check the original private link before paying.',now()
 FROM due d JOIN commerce_reminders r ON r.invoice=d.id AND r.token_hash=d.token JOIN users u ON u.id=r.subscriber AND u.status='active')
 INSERT INTO commerce_history(object_id,action) SELECT id,'reminder_due' FROM due`);
}

// A separate fixture lookup consumes only committed attempts. Live dispatch is unavailable.
export async function settleFixturePayroll(){
 if(!simulationAllowed()||process.env.KONEK_PROVIDER_DISABLED==="true")return;
 const pending=(await query(`SELECT a.id,r.company,r.reference,r.amount+r.fee AS total FROM commerce_attempts a
 JOIN commerce_rows r USING(run,row_id) WHERE a.state='unknown' AND a.created_at<now()-interval '10 seconds'
 AND r.reference NOT LIKE 'WAIT-%' ORDER BY a.created_at LIMIT 100`)).rows;
 for(const p of pending)await report(p.id,p.company,p.reference,Number(p.total),p.reference.startsWith("FAIL-")?"failed":"paid");
}
