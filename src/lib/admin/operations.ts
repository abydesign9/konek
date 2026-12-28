import {command} from "@/lib/commerce/service";
import {testDeposit} from "@/lib/wallet/creditFromPayment";
import {syntheticBooks} from "@/lib/books/synthetic";
import {withTransaction} from "@/lib/db";
import {ensure,label,positive} from "@/lib/commerce/rules";
import {wallet,move} from "@/lib/commerce/access";
import {simulationAllowed,requireSimulation} from "@/lib/security/programmes";
import {allowed,permissions,govern,reports} from "./governance";
const transitions:Record<string,string[]>={open:["assigned"],assigned:["customer","partner","resolved"],customer:["assigned","resolved"],partner:["assigned","resolved"],resolved:["closed","assigned"]};
export async function operations(admin:string,b:Record<string,unknown>,caseRoute=false){
 const area=String(b.area),action=String(b.action);
 // Only case records and their audit history are available outside simulation.
 const casesOnly=caseRoute||!simulationAllowed();
 if(casesOnly){
  ensure(["view","open","assigned","customer","partner","resolved","closed","escalate"].includes(action),"This action is unavailable.");
  if(action!=="view")ensure(typeof b.id==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(b.id),"Enter a valid record ID.");
 }else requireSimulation();
 if(area==="finance"&&["reviewPayroll","approvePayroll"].includes(action)){
  const actor=await withTransaction(async c=>{
   const {user,grants}=await allowed(c,admin);
   ensure(user&&grants.includes(permissions.finance)&&await syntheticBooks(c)&&
     (await c.query("SELECT 1 FROM admin_users WHERE id=$1 AND role='super_admin'",[admin])).rowCount,"Super admin required");
   return user;
  });
  return command({company:String(b.company),actor},{action:action==="reviewPayroll"?"readMemo":"approve",id:b.id,version:b.version,
    reason:action==="approvePayroll"?b.reason:undefined,pin:b.pin},String(b.key),admin);
 }
 return withTransaction(async c=>{
  const {user,grants}=await allowed(c,admin);
  const areas=Object.keys(permissions).filter(k=>grants.includes(permissions[k]));
  ensure(areas.includes(area),"Permission required");
  const log=async(subject:string,before:unknown,after:unknown,reason:string)=>{
   await c.query("INSERT INTO ops_history(actor,area,subject,action,reason,before_value,after_value) VALUES($1,$2,$3,$4,$5,$6,$7)",[admin,area,subject,action,reason,before,after]);
  };
  if(["restrict","releaseHold","proposePolicy","approvePolicy","rejectPolicy","requestRoute"].includes(action))return govern(c,admin,b,log);
  if(action==="view"||action==="export"){
   ensure(action!=="export"||grants.includes("reconciliation.view")&&area==="finance"&&label(b.reason));
   const cases=(await c.query("SELECT *,owner=$2 AS mine FROM ops_cases WHERE area=$1 ORDER BY (state='closed'),due LIMIT 100",[area,admin])).rows;
   const history=(await c.query("SELECT subject,action,reason,created_at,actor FROM ops_history WHERE area=$1 ORDER BY created_at DESC LIMIT 100",[area])).rows;
   if(casesOnly){
    await log(admin,null,{count:cases.length,scope:area},"Case review");
    return {at:new Date(),cases,history,missing:"Up to 100 cases, ordered by deadline."};
   }
   const corrections=area==="finance"?(await c.query(`SELECT f.id,f.attempt,f.maker<>$1 AS independent,f.reason,f.evidence,r.fee FROM ops_fee_corrections f
    JOIN commerce_attempts a ON a.id=f.attempt JOIN commerce_rows r USING(run,row_id) WHERE f.posting IS NULL ORDER BY f.created_at LIMIT 100`,[admin])).rows:[];
   const risks=area==="risk"?(await c.query(`SELECT id,flag,created_at FROM risk_flags WHERE NOT resolved ORDER BY created_at LIMIT 100`)).rows:[];
   const expiries=area==="risk"?(await c.query(`SELECT id,identity_valid_until FROM users WHERE identity_valid_until<now()+interval '30 days' ORDER BY identity_valid_until LIMIT 100`)).rows:[];
   const refunds=area==="finance"?(await c.query(`SELECT r.*,maker<>$1 AS independent,
    (SELECT amount FROM commerce_receipts WHERE id=r.receipt)-(SELECT coalesce(sum(amount),0) FROM ops_returns x WHERE x.receipt=r.receipt AND x.state='approved') AS remaining FROM ops_returns r ORDER BY created_at DESC LIMIT 100`,[admin])).rows:[];
   const unsettled=area==="finance"?(await c.query(`SELECT a.id,r.amount+r.fee AS amount,a.created_at FROM commerce_attempts a JOIN commerce_rows r USING(run,row_id)
    WHERE a.state='unknown' ORDER BY a.created_at LIMIT 100`)).rows:[];
   const reviews=area==="finance"?(await c.query("SELECT id,invoice,amount,created_at FROM commerce_receipts WHERE state='review' ORDER BY created_at LIMIT 100")).rows:[];
   const days=[1,7,30,90].includes(Number(b.days))?Number(b.days):30;
   const metrics=area==="finance"?(await c.query(`WITH activity AS (
    SELECT t.*,p.cost,p.loss,p.tax_minor,p.pass_minor,p.rate_version,p.txn AS matched,row_number() OVER (PARTITION BY t.user_id ORDER BY t.created_at,t.id) AS sequence FROM transactions t LEFT JOIN ops_report_lines p ON p.txn=t.id AND p.currency=t.currency AND p.amount=t.amount_minor AND p.route=coalesce(t.vendor,'internal') AND p.reported_at<=now() WHERE status='delivered')
    SELECT type,currency,coalesce(vendor,'internal') route,count(*) AS successful,sum(amount_minor) AS volume,sum(fee_minor) AS fees,count(*)-count(matched) AS missing_reports,
    CASE WHEN count(*)=count(matched) THEN sum(cost) END AS provider_cost,
    CASE WHEN count(*)=count(matched) THEN sum(loss) END AS loss,
    CASE WHEN count(*)=count(tax_minor) THEN sum(tax_minor) END AS tax,
    CASE WHEN count(*)=count(pass_minor) THEN sum(pass_minor) END AS pass_through,
    CASE WHEN count(*)=count(tax_minor+pass_minor) THEN sum(fee_minor-cost-tax_minor-pass_minor) END AS net_fees,
    CASE WHEN count(*)=count(tax_minor+pass_minor) THEN sum(fee_minor-cost-tax_minor-pass_minor-loss) END AS net_contribution,
    count(DISTINCT user_id) FILTER(WHERE sequence=1) AS first_users,count(DISTINCT user_id) FILTER(WHERE sequence>1) AS repeat_users
    FROM activity WHERE created_at>=now()-$1::int*interval '1 day' AND ($2::text IS NULL OR type=$2)
    AND ($3::text IS NULL OR currency=$3) AND ($4::text IS NULL OR coalesce(vendor,'internal')=$4)
    AND ($5::text IS NULL OR CASE WHEN sequence=1 THEN 'first' ELSE 'repeat' END=$5) GROUP BY 1,2,3 ORDER BY 1,2,3 LIMIT 150`,
    [days,b.product||null,b.currency||null,b.route||null,b.cohort||null])).rows:[];
   const evidenceMode=area==="finance"&&await syntheticBooks(c);
   const payroll=evidenceMode&&action==="view"?(await c.query(`SELECT r.id,r.company,r.version,r.evidence,r.total,b.legal_name,
     (SELECT jsonb_agg(jsonb_build_object('name',e->>'name','last',e->>'last','amount',e->>'minor','fee',e->>'fee','ref',e->>'reference')) FROM jsonb_array_elements(r.content) e) payments
     FROM commerce_runs r JOIN business_accounts b ON b.id=r.company
     JOIN business_team_members m ON m.business_account_id=r.company AND m.status='active' AND m.role='approver'
     JOIN users u ON u.id=m.user_id JOIN admin_users a ON a.email=u.email
     WHERE a.id=$1 AND a.active AND a.role='super_admin' AND r.kind='payroll' AND r.state='draft' AND r.author<>u.id
     ORDER BY r.created_at DESC LIMIT 50`,[admin])).rows:[];
   const bank=area==="finance"?(await c.query(`SELECT l.id,l.file_ref,l.row_no,l.txn,l.amount,l.currency,l.recorded_by<>$1 AS independent,
     m.case_id,m.created_at AS matched_at,
     CASE WHEN t.type='fund_wallet' AND t.status='pending_vendor' THEN coalesce(b.balance_minor,0) END AS opening
     FROM ops_bank_lines l LEFT JOIN ops_bank_matches m ON m.line=l.id JOIN transactions t ON t.id=l.txn
     LEFT JOIN ledger_accounts a ON a.owner_id=t.user_id AND a.owner_type='user' AND a.currency=t.currency AND a.kind='wallet'
     LEFT JOIN account_balances b ON b.account_id=a.id
     ORDER BY (m.line IS NULL) DESC,l.created_at DESC LIMIT 150`,[admin])).rows:[];
   const exposure=area==="finance"?(await c.query(`SELECT t.currency,count(*) AS outstanding,
     count(*) FILTER(WHERE c.owner IS NULL) AS unassigned,count(*) FILTER(WHERE c.owner IS NOT NULL) AS assigned,
     sum(t.amount_minor) AS amount FROM ops_cases c JOIN transactions t ON t.id=c.reference
     WHERE c.area='finance' AND c.partner='payout' AND c.state NOT IN ('resolved','closed') GROUP BY t.currency ORDER BY 1`)).rows:[];
   const products=area==="finance"?(await c.query(`WITH mix AS (
     SELECT t.type,t.currency,t.status,t.amount_minor,p.refund_minor
     FROM transactions t LEFT JOIN ops_report_lines p ON p.txn=t.id AND p.amount=t.amount_minor AND p.currency=t.currency
       AND p.route=coalesce(t.vendor,'internal') AND p.reported_at<=now()
     WHERE t.created_at>=now()-$1::int*interval '1 day' AND t.type IN ('airtime','data','cable','electricity','exam_pin','betting','intl_topup','esim')
      AND t.status IN ('delivered','refunded','failed') AND ($2::text IS NULL OR t.type=$2) AND ($3::text IS NULL OR t.currency=$3)
      AND ($4::text IS NULL OR coalesce(t.vendor,'internal')=$4))
     SELECT currency,coalesce(type,'All products') AS product,count(*) FILTER(WHERE status<>'failed') AS fulfilled,
      count(*) FILTER(WHERE status='failed') AS failures,sum(CASE WHEN status='failed' THEN 0 ELSE amount_minor END) AS gross,
      CASE WHEN count(*) FILTER(WHERE status='delivered' AND refund_minor IS NULL)=0 THEN
        sum(CASE WHEN status='delivered' THEN amount_minor-refund_minor ELSE 0 END) END AS net
      FROM mix GROUP BY GROUPING SETS((currency,type),(currency)) ORDER BY 1,2`,[days,b.product||null,b.currency||null,b.route||null])).rows:[];
   const balances=area==="finance"?(await c.query(`SELECT a.currency,
    coalesce(sum(e.amount_minor) FILTER(WHERE j.created_at<now()-$1::int*interval '1 day'),0) AS opening,
    sum(e.amount_minor) AS closing FROM ledger_entries e JOIN journals j ON j.id=e.journal_id JOIN ledger_accounts a ON a.id=e.account_id
    WHERE a.kind='wallet' AND a.owner_type IN ('user','business') GROUP BY a.currency`,[days])).rows:[];
   // Aggregate only. The two dates are calendar-month boundaries in Lagos.
   const cohorts=area==="finance"?(await c.query(`WITH members AS (
     SELECT u.id,coalesce(s.channel,'Unattributed') AS channel,date_trunc('month',u.created_at AT TIME ZONE 'Africa/Lagos') AS month FROM users u LEFT JOIN admin_signup_sources s ON s.member=u.id
     WHERE u.created_at>=date_trunc('month',now())-interval '12 months'
   ), activity AS (
     SELECT m.month,m.id,m.channel,
       bool_or(t.created_at IS NOT NULL AND t.created_at<((m.month+interval '1 month') AT TIME ZONE 'Africa/Lagos')) AS converted,
       bool_or(t.created_at>=((m.month+interval '1 month') AT TIME ZONE 'Africa/Lagos')) AS returned
     FROM members m LEFT JOIN transactions t ON t.user_id=m.id AND t.status='delivered'
       AND t.type IN ('airtime','data','electricity','cable','exam_pin','betting','gift_card','intl_topup','intl_data','esim')
       AND t.created_at>=m.month AT TIME ZONE 'Africa/Lagos' AND t.created_at<(m.month+interval '2 months') AT TIME ZONE 'Africa/Lagos'
     GROUP BY m.month,m.id,m.channel)
     SELECT to_char(month,'YYYY-MM') AS month,channel,count(*) AS signups,count(*) FILTER(WHERE converted) AS first_purchase,
       count(*) FILTER(WHERE converted AND returned) AS returned,
       round(100.0*count(*) FILTER(WHERE converted)/count(*),2) AS conversion_percent,
       round(100.0*count(*) FILTER(WHERE converted AND returned)/nullif(count(*) FILTER(WHERE converted),0),2) AS retention_percent,
       CASE WHEN month+interval '2 months'>now() AT TIME ZONE 'Africa/Lagos' THEN 'In progress' ELSE 'Closed' END AS period
     FROM activity GROUP BY month,channel HAVING count(*)>=10 ORDER BY month DESC,channel`)).rows:[];
   const funds=area==="finance"?(await c.query(`SELECT a.currency,
    sum(e.amount_minor) AS liability,
    coalesce(sum(e.amount_minor) FILTER(WHERE a.kind='payroll_hold'),0) AS payroll_reserved,
    coalesce(sum(e.amount_minor) FILTER(WHERE a.kind='wallet'),0) AS available,
    'Open · rate evidence required' AS fx_review
    FROM ledger_entries e JOIN ledger_accounts a ON a.id=e.account_id
    WHERE (a.kind='wallet' AND a.owner_type IN ('user','business')) OR (a.kind='payroll_hold' AND a.owner_type='platform')
    GROUP BY a.currency ORDER BY a.currency`)).rows:[];
   const routes=area==="partners"?(await c.query(`SELECT coalesce(vendor,'internal') AS route,currency,count(*) AS attempts,
    count(*) FILTER(WHERE status='delivered') AS delivered,round(100.0*count(*) FILTER(WHERE status='delivered')/count(*),2) AS success_percent,
    round(extract(epoch FROM now()-min(created_at) FILTER(WHERE status IN ('initiated','pending_vendor')))/60) AS pending_minutes,min(created_at) FILTER(WHERE status IN ('initiated','pending_vendor')) AS oldest,
    round(avg(extract(epoch FROM updated_at-created_at)) FILTER(WHERE status='delivered')) AS seconds FROM transactions
    WHERE created_at>=now()-interval '30 days' GROUP BY 1,2 ORDER BY 1,2`)).rows:[];
   await log(admin,null,{count:cases.length,days,scope:area},action==="export"?String(b.reason):"Queue review");
   return {...await reports(c,area,admin),products,cohorts,funds,exposure,payroll,bank,evidenceMode,at:new Date(),areas,cases,history,refunds,corrections,risks,expiries,unsettled,reviews,metrics,balances,routes,canRefund:grants.includes("refunds.issue"),missing:"Simulation only. Live partner feeds unavailable. Missing or mismatched evidence leaves contribution unknown."};
  }
  ensure(label(b.reason),"Enter a short reason without customer details");
  if(action==="receipt"){
   ensure(area==="support");
   const t=(await c.query("SELECT id,user_id,currency,amount_minor FROM transactions WHERE id::text=$1 AND status='delivered' FOR UPDATE",[b.id])).rows[0];
   ensure(t,"Only a delivered transaction can be reissued");
   ensure(!(await c.query("SELECT 1 FROM ops_history WHERE subject=$1 AND action='receipt' AND created_at>now()-interval '1 hour'",[t.id])).rowCount,"Already sent this hour");
   await c.query("INSERT INTO notifications(user_id,channel,kind,title,body,sent_at) VALUES($1,'in_app','txn_receipt','Payment receipt',$2,now())",[t.user_id,t.currency+" "+(Number(t.amount_minor)/100).toFixed(2)+" delivered · "+t.id]);
   await log(t.id,null,{destination:"original_inbox"},b.reason);return {id:t.id};
  }
  if(action==="correct"||action==="postCorrection"){
   ensure(area==="finance"&&grants.includes("refunds.issue"));
   const f=action==="correct"?null:(await c.query("SELECT * FROM ops_fee_corrections WHERE id::text=$1 FOR UPDATE",[b.id])).rows[0];
   if(action==="postCorrection"){
    ensure(f&&f.maker!==admin);
    const source=await allowed(c,f.maker);
    ensure(source.user!==user&&source.grants.includes("refunds.issue"));
    if(f.posting)return {id:f.id,replay:true};
   }
   const row=(await c.query(`SELECT a.id,r.company,r.fee FROM commerce_attempts a JOIN commerce_rows r USING(run,row_id)
    WHERE a.id::text=$1 AND a.state='paid' AND a.posting IS NOT NULL FOR SHARE`,[f?.attempt??b.id])).rows[0];
   ensure(row&&positive(Number(row.fee)),"Confirmed payroll attempt required");
   if(!f){
    ensure(label(b.evidence));
    const result=(await c.query("INSERT INTO ops_fee_corrections(attempt,maker,evidence,reason) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id",[row.id,admin,b.evidence,b.reason])).rows[0];
    ensure(result,"Correction already requested");await log(result.id,null,{attempt:row.id,fee:row.fee},b.reason);return result;
   }
   const posting=await move(c,row.company,"payroll_clearing","wallet",Number(row.fee),"Fee correction "+row.id);
   await c.query("UPDATE ops_fee_corrections SET checker=$2,posting=$3 WHERE id=$1",[f.id,admin,posting]);
   await log(f.id,{posting:null},{posting,fee:row.fee},b.reason);return {id:f.id};
  }
  if(action==="find"){
   ensure(area==="support"&&typeof b.search==="string");
   const results=(await c.query(`SELECT t.id,t.type,t.status,t.created_at,t.updated_at,concat('••••',right(u.phone,4)) contact
    FROM transactions t JOIN users u ON u.id=t.user_id WHERE t.id::text=$1 OR u.id::text=$1 OR
    ($1 ~ '^[0-9]{4}$' AND right(u.phone,4)=$1) ORDER BY t.created_at DESC LIMIT 20`,[b.search])).rows;
   await log(admin,null,{ids:results.map(r=>r.id)},b.reason);return {results};
  }
  if(action==="propose"||action==="approve"||action==="reject"){
   ensure(area==="finance"&&grants.includes("refunds.issue"));
   const proposal=action==="propose"?null:(await c.query("SELECT * FROM ops_returns WHERE id::text=$1 FOR UPDATE",[b.id])).rows[0];
   if(action!=="propose"){
    ensure(proposal&&proposal.maker!==admin);
    const maker=await allowed(c,proposal.maker);
    ensure(maker.user!==user&&maker.grants.includes("refunds.issue"));
    if(proposal.state==="approved"&&action==="approve")return {id:proposal.id,replay:true};
    ensure(proposal.state==="pending");
   }
   const r=(await c.query(`SELECT r.id,r.invoice,r.amount,i.company,i.total,i.paid,i.returned FROM commerce_receipts r
    JOIN commerce_invoices i ON i.id=r.invoice WHERE r.id::text=$1 AND r.state='settled' AND r.journal IS NOT NULL FOR UPDATE OF i`,[proposal?.receipt??b.id])).rows[0];
   ensure(r,"Original settled receipt required");
   const used=Number((await c.query("SELECT coalesce(sum(amount),0) n FROM ops_returns WHERE receipt=$1 AND state='approved'",[r.id])).rows[0].n);
   const amount=proposal?Number(proposal.amount):b.amount;
   ensure(positive(amount)&&amount<=Number(r.amount)-used,"Return exceeds the original receipt");
   if(!proposal){
    ensure(label(b.evidence)&&b.destination==="original","Original payer and evidence required");
    const row=(await c.query("INSERT INTO ops_returns(receipt,maker,amount,reason,evidence) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id",[r.id,admin,amount,b.reason,b.evidence])).rows[0];
    ensure(row,"Duplicate evidence or return already pending");
    await c.query("UPDATE commerce_invoices SET disputed=true,next_notice=NULL WHERE id=$1",[r.invoice]);
    await log(row.id,null,{receipt:r.id,amount,destination:"original",evidence:b.evidence},b.reason);return row;
   }
   let posting=null;
   if(action==="approve"){
    ensure((await wallet(c,r.company,"USD")).available>=amount,"Insufficient settled funds");
    posting=await move(c,r.company,"wallet","invoice_clearing",amount,"Return to original receipt "+r.id,"USD");
    await c.query("UPDATE commerce_invoices SET returned=returned+$2,state=CASE WHEN returned+$2=paid THEN 'refunded' ELSE 'partial_return' END WHERE id=$1",[r.invoice,amount]);
   }
   const state=posting?"approved":"rejected";
   await c.query("UPDATE ops_returns SET state=$2,checker=$3,posting=$4 WHERE id=$1",[proposal.id,state,admin,posting]);
   await log(proposal.id,{state:"pending"},{state,posting,amount,receipt:r.id},b.reason);return {id:proposal.id};
  }
  ensure(label(b.evidence),"Evidence reference required");
  if(action==="recordBankLine"||action==="reportCosts"){
   ensure(area==="finance"&&await syntheticBooks(c),"Isolated finance tests only");
   const txn=(await c.query("SELECT id,currency,amount_minor,coalesce(vendor,'internal') AS route,status FROM transactions WHERE id::text=$1 FOR SHARE",[b.id])).rows[0];
   ensure(txn&&(txn.status==="delivered"||action==="recordBankLine"&&await testDeposit(c,txn.id)),"Choose a delivered transaction or verified test deposit");
   if(action==="recordBankLine"){
    ensure(positive(b.row)&&positive(b.amount)&&b.currency===txn.currency&&String(b.amount)===txn.amount_minor,"Check row, amount and currency");
    const line=(await c.query(`INSERT INTO ops_bank_lines(file_ref,row_no,txn,amount,currency,recorded_by)
     VALUES(upper($1),$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING id`,[b.evidence,b.row,b.id,b.amount,b.currency,admin])).rows[0];
    ensure(line,"Bank file row already recorded");await log(line.id,null,{txn:txn.id,file:b.evidence,row:b.row},b.reason);return {id:line.id};
   }
   ensure(label(b.rate)&&[b.cost,b.loss,b.tax,b.passThrough,b.refund].every(x=>x===0||positive(x))&&Number(b.refund)<=Number(txn.amount_minor),"Check costs, refund and rate version");
   const saved=await c.query(`INSERT INTO ops_report_lines(txn,route,currency,amount,cost,loss,tax_minor,pass_minor,refund_minor,rate_version)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING RETURNING txn`,[txn.id,txn.route,txn.currency,txn.amount_minor,b.cost,b.loss,b.tax,b.passThrough,b.refund,b.rate]);
   ensure(saved.rowCount,"A report already exists. Retain the original for review.");
   await log(txn.id,null,{rate:b.rate,evidence:b.evidence},b.reason);return {id:txn.id};
  }
  if(action==="open"){
   if(area==="risk"&&b.partner==="payout"){
    ensure((await c.query("SELECT 1 FROM transactions WHERE id::text=$1 AND status IN ('pending_vendor','pending') FOR SHARE",[b.id])).rowCount,
      "Choose an original transaction awaiting a provider result");
   }
   if(area==="finance"&&b.partner==="payout")ensure((await c.query(`SELECT 1 FROM transactions t WHERE t.id::text=$1
     AND NOT EXISTS(SELECT 1 FROM ops_bank_matches m WHERE m.txn=t.id) FOR SHARE`,[b.id])).rowCount,"Choose an unmatched transaction");
   ensure(["standard","urgent"].includes(String(b.priority))&&["NG","GB"].includes(String(b.jurisdiction))&&["school","issuer","payout","internal"].includes(String(b.partner)));
   const minutes=b.priority==="urgent"?15:(b.jurisdiction==="GB"?480:240)+(b.partner==="school"?240:0);
   const row=(await c.query(`INSERT INTO ops_cases(area,reference,priority,partner,jurisdiction,due,next_update,evidence,reason)
    VALUES($1,$2,$3,$4,$5,now()+$6::int*interval '1 minute',now()+$6::int*interval '1 minute',$7,$8) ON CONFLICT DO NOTHING RETURNING *`,
    [area,b.id,b.priority,b.partner,b.jurisdiction,minutes,b.evidence,b.reason])).rows[0];
   ensure(row,"Case already open");await log(row.id,null,row,b.reason);return {id:row.id};
  }
  const old=(await c.query("SELECT * FROM ops_cases WHERE id::text=$1 AND area=$2 FOR UPDATE",[b.id,area])).rows[0];
  if(action==="matchSettlement"){
   ensure(area==="finance"&&await syntheticBooks(c)&&old?.owner===admin&&old.version===b.version&&old.partner==="payout"&&
     ["assigned","customer","partner"].includes(old.state),"Assign the current settlement case first");
   await testDeposit(c,old.reference,true);
   const match=(await c.query(`INSERT INTO ops_bank_matches(line,case_id,txn,matched_by,reason)
    SELECT l.id,$2,t.id,$3,$4 FROM ops_bank_lines l JOIN transactions t ON t.id=l.txn
     WHERE l.id::text=$1 AND l.txn=$5 AND l.amount=t.amount_minor AND l.currency=t.currency AND l.recorded_by<>$3
      AND t.status='delivered' ON CONFLICT DO NOTHING RETURNING line`,[b.line,old.id,admin,b.reason,old.reference])).rows[0];
   ensure(match,"An unused matching row from another finance officer is required");
   const changed=(await c.query(`UPDATE ops_cases SET state='resolved',evidence=$2,reason=$3,version=version+1 WHERE id=$1 RETURNING *`,[old.id,match.line,b.reason])).rows[0];
   await log(old.id,old,changed,b.reason);return {id:old.id};
  }
  if(area==="finance"&&old?.partner==="payout"){
   ensure(action!=="resolved","Match an independent bank row before resolution");
   if(action==="assigned")ensure(!(await c.query("SELECT 1 FROM ops_bank_matches WHERE case_id=$1",[old.id])).rowCount,"Settlement already matched");
  }
  if(area==="risk"&&old?.partner==="payout"&&action==="resolved"){
   ensure((await c.query("SELECT 1 FROM transactions WHERE id::text=$1 AND status IN ('delivered','failed','refunded') FOR SHARE",[old.reference])).rowCount,
     "The original transaction is still awaiting a confirmed outcome");
  }
  if(action==="escalate"){
   ensure(old&&old.owner===admin&&old.version===b.version&&!["closed","resolved"].includes(old.state));
   const changed=(await c.query("UPDATE ops_cases SET priority='urgent',reason=$2,evidence=$3,next_update=now()+interval '15 minutes',due=least(due,now()+interval '15 minutes'),version=version+1 WHERE id=$1 RETURNING *",[old.id,b.reason,b.evidence])).rows[0];
   await log(old.id,old,changed,b.reason);return {id:old.id};
  }
  ensure(old&&old.version===b.version&&transitions[old.state]?.includes(action)&&(!old.owner||old.owner===admin),"Refresh case ownership and status");
  const changed=(await c.query(`UPDATE ops_cases SET owner=$2,state=$3,reason=$4,evidence=$5,version=version+1,
   next_update=now()+interval '15 minutes' WHERE id=$1 RETURNING *`,[old.id,admin,action,b.reason,b.evidence])).rows[0];
  await log(old.id,old,changed,b.reason);return {id:old.id};
 });
}
