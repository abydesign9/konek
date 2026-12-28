import {requirements,routes,type PayoutScope} from "./routing";
import {newOrdersAllowed} from "@/lib/security/programmes";
import {checkScope} from "@/lib/commerce/policy";
import {developmentAdapter} from "@/lib/payments/development";
import type {Context} from "./operations";
import {choose,data,date,text,uuid} from "./inputs";
import {check,integer,currencies} from "./math";
import {cashier,reviewer} from "./model";
import {bases,events,calculate,parseBatch,batchTotals,shareOf,type Rule,type People} from "./incentive";
import {syntheticBooks} from "./synthetic";

export async function checkPayoutRelease(ctx:Context){
 check(newOrdersAllowed()&&await syntheticBooks(ctx.db),"Test payments are paused.",403);
 await checkScope(ctx.db,ctx.company,"payroll");
 const enabled=await ctx.db.query("SELECT 1 FROM service_controls WHERE service='payroll' AND mode='internal' FOR SHARE");
 check(enabled.rowCount,"Payment service is paused. Existing approvals are retained.",409);
}

export async function readPeople(db:Context["db"],company:string):Promise<People>{
 const rows=async(sql:string)=>(await db.query(sql,[company])).rows;
 return {
   awards:await rows("SELECT id,invoice,rule,actor,reviewer,version,approved::float8 FROM business_books.awards WHERE company=$1 ORDER BY created_at DESC"),
   controls:await rows("SELECT DISTINCT ON(currency) currency,version,threshold::float8,reason,rules FROM business_books.controls WHERE company=$1 ORDER BY currency,version DESC"),
   batches:await rows("SELECT id,label,currency,state,actor,branch,department FROM business_books.batches WHERE company=$1 ORDER BY created_at DESC"),
   transfers:await rows("SELECT id,batch,payee,amount::float8,fee::float8,method,reference,category,revision,state FROM business_books.transfers WHERE company=$1 ORDER BY batch,position"),
   reviews:await rows("SELECT r.subject,r.actor,r.role,r.version,r.kind,r.value::float8,r.note,r.created_at,r.profile_version,(r.kind IN ('payroll','batch') AND r.profile_version<>coalesce(q.version,0)) AS expired FROM business_books.reviews r LEFT JOIN business_books.current_assignments q ON q.company=r.company AND q.member=r.actor WHERE r.company=$1 ORDER BY r.created_at DESC"),
   events:await rows("SELECT transfer,revision,outcome,reason,created_at FROM business_books.transfer_events WHERE company=$1 ORDER BY created_at DESC")
 } as People;
}
async function policy(ctx:Context,currency:string){
 return ctx.one("SELECT threshold::float8,version,rules FROM business_books.controls WHERE company=$1 AND currency=$2 ORDER BY version DESC LIMIT 1",currency);
}
// A higher threshold never drops the mandatory independent reviewer.
export async function signoff(ctx:Context,id:string,kind:string,maker:string,currency:string,value:number,sign:boolean,scope:PayoutScope[]){
 const {one,role,actor}=ctx,control=await policy(ctx,currency),version=control?.version||0;
 if(sign){
   check(reviewer(role)&&actor!==maker,"Independent approval required.",403);
   const row=await one(`INSERT INTO business_books.reviews(company,subject,actor,version,kind,value,role,note,profile_version)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,coalesce((SELECT version FROM business_books.current_assignments WHERE company=$1 AND member=$3),0)) ON CONFLICT DO NOTHING RETURNING actor`,id,actor,version,kind,value,role,text(ctx.b.note,240));
   check(row,"Already reviewed.",409);
 }
 const required=requirements(control?{threshold:control.threshold,rules:control.rules}:undefined,kind,value,scope);
 const approvals=await one(`SELECT count(*)::int AS n,array_agg(r.role) AS roles FROM business_books.reviews r
   JOIN business_accounts a ON a.id=r.company JOIN users u ON u.id=r.actor AND u.status='active' AND identity_tier(u)>=1
   WHERE r.company=$1 AND subject=$2 AND version=$3 AND value=$4 AND kind=$5 AND r.actor<>$6
   AND r.profile_version=coalesce((SELECT q.version FROM business_books.current_assignments q WHERE q.company=r.company AND q.member=r.actor),0)
   AND ((a.owner_user_id=r.actor AND r.role='owner') OR EXISTS(SELECT 1 FROM business_team_members m WHERE m.business_account_id=$1
    AND m.user_id=r.actor AND m.status='active' AND m.role IN ('finance','approver') AND m.role::text=r.role
    AND NOT EXISTS(SELECT 1 FROM business_books.current_assignments q WHERE q.company=r.company AND q.member=r.actor
       AND q.profile IS NOT NULL AND NOT (CASE WHEN r.kind='payroll' THEN 'cycleStep' ELSE 'batchReview' END = ANY(q.permissions)))))`,id,version,value,kind,maker);
 const ok=approvals!.n>=required.count&&required.roles.every(role=>approvals!.roles?.includes(role));
 if(!sign)check(ok,"Current independent approvals required. Review again before execution.",409);
 return ok;
}
async function beneficiary(ctx:Context,label:string){
 const {rows}=await ctx.db.query(`SELECT p.id FROM business_books.payees p WHERE p.company=$1 AND p.label=$2 AND p.state='approved' AND
   ((kind='employee' AND EXISTS(SELECT 1 FROM business_employees e LEFT JOIN business_books.employment h ON h.company=$1 AND h.employee=e.id
     WHERE e.id=p.subject AND e.business_account_id=$1 AND e.status='active' AND coalesce(h.state,'active')='active'))
    OR (kind='supplier' AND EXISTS(SELECT 1 FROM business_books.contacts c WHERE c.company=$1 AND c.id=p.subject AND NOT c.archived))) FOR SHARE`,[ctx.company,label]);
 check(rows.length===1,"Select an active, uniquely labelled approved test beneficiary.");
 return rows[0].id as string;
}

export async function allocate(ctx:Context,employee:string,currency:string,due:string,ids:unknown,exclude?:string){
 check(Array.isArray(ids)&&ids.length<=100&&new Set(ids).size===ids.length,"Check commission selections.");
 const result:{id:string;amount:number}[]=[];
 for(const id of ids){
   check(uuid(id));
   const a=await ctx.one("SELECT invoice,rule,approved::float8 FROM business_books.awards WHERE company=$1 AND id=$2 FOR UPDATE",id);
   check(a&&a.approved&&a.rule.due<=due,"Select an approved commission due by payday.");
   const d=await ctx.document(a.invoice);
   check(d.currency===currency&&calculate(d,a.rule).earned===a.approved,"Commission changed. Review the invoice again.",409);
   const held=await ctx.one(`SELECT coalesce(sum((x->>'amount')::bigint),0)::float8 AS n FROM business_books.documents d
     CROSS JOIN LATERAL jsonb_array_elements(d.body->'awards') x WHERE d.company=$1 AND d.kind='payroll'
     AND d.state<>'rejected' AND d.body->>'employee'=$2 AND x->>'id'=$3 AND d.id IS DISTINCT FROM $4::uuid`,employee,id,exclude||null);
   const amount=shareOf(a.rule,a.approved,employee)-held!.n;
   check(amount>0,"This share is already reserved or has been paid.",409);
   result.push({id,amount});
 }
 return result;
}

export async function settlements(ctx:Context){
 const {b,role,one,op,actor,company,db}=ctx;
 if(!["commissionRule","commissionReview","limitRule","submitBatch","batchReview","batchRun","batchCancel"].includes(op))return;
 check(reviewer(role)&&await syntheticBooks(db),"This action requires an isolated test workspace.",403);
 const finance=()=>check(cashier(role),"Finance access required.",403);
 if(op==="limitRule"){
   check(role==="owner","Owner access required.",403);
   const currency=choose(b.currency,currencies),prev=await policy(ctx,currency);
   check((prev?.version||0)===b.version,"Refresh the approval rules.",409);
   await one("INSERT INTO business_books.controls(company,currency,threshold,version,actor,reason,rules) VALUES($1,$2,$3,$4,$5,$6,$7)",currency,integer(b.threshold,9e12,1),Number(b.version)+1,actor,text(b.reason,240,true),JSON.stringify(routes(b.rules??prev?.rules)));
   return company;
 }
 if(op==="commissionRule"){
   finance();
   const d=await ctx.document(b.invoice);
   check(d.kind==="invoice"&&d.state==="issued"&&!d.disputed,"Choose an undisputed invoice.");
   check(!await one("SELECT 1 FROM business_books.awards WHERE company=$1 AND invoice=$2",d.id),"This invoice already has a commission rule.",409);
   check(Array.isArray(b.team)&&b.team.length>0&&b.team.length<=30);
   const team=b.team.map(v=>{const x=data(v);check(uuid(x.employee));return {employee:x.employee,share:integer(x.share,10000,1)};});
   check(new Set(team.map(x=>x.employee)).size===team.length&&team.reduce((n,x)=>n+x.share,0)===10000,"Split exactly 100% between distinct employees.");
   for(const x of team)check(await one(`SELECT 1 FROM business_employees e JOIN business_books.employment p ON p.employee=e.id AND p.company=$1
     WHERE e.business_account_id=$1 AND e.id=$2 AND e.status='active' AND p.state='active'`,x.employee),"Choose active employees.");
   const rule:Rule={basis:choose(b.basis,bases),event:choose(b.event,events),fixed:integer(b.fixed??0),rate:integer(b.rate??0,10000),
    cost:integer(b.cost??0),target:integer(b.target??0),upper:integer(b.upper??0,10000),item:text(b.item),customer:text(b.customer),
    due:date(b.due),team,tax:b.tax===true,delivery:b.delivery===true,discount:b.discount!==false,deposit:b.deposit===true};
   check((rule.basis==="fixed"?rule.fixed:rule.rate)&&(!["target","tiered"].includes(rule.basis)||rule.target)&&
    (rule.basis!=="tiered"||rule.upper)&&(rule.basis!=="profit"||rule.cost),"Check basis, rate and applicable thresholds.");
   calculate(d,rule);
   return (await one("INSERT INTO business_books.awards(company,invoice,actor,rule) VALUES($1,$2,$3,$4) RETURNING id",d.id,actor,rule))!.id as string;
 }
 if(op==="commissionReview"){
   check(uuid(b.id));
   const a=await one("SELECT *,approved::float8 AS amount FROM business_books.awards WHERE company=$1 AND id=$2 FOR UPDATE",b.id);
   check(a&&a.actor!==actor,"Independent approval required.",403);
   const amount=calculate(await ctx.document(a.invoice),a.rule).earned;
   check(a.version===b.version&&amount===b.amount&&a.amount!==amount&&(amount>0||a.amount!==null),"Refresh the commission statement.",409);
   await one("INSERT INTO business_books.reviews(company,subject,version,actor,role,kind,value,note) VALUES($1,$2,$3,$4,$5,'commission',$6,$7)",b.id,a.version,actor,role,amount,text(b.note,240,a.amount!==null));
   await one("UPDATE business_books.awards SET version=version+1,approved=$3,reviewer=$4 WHERE company=$1 AND id=$2",b.id,amount,actor);
   return b.id;
 }
 if(op==="submitBatch"){
   finance();
   const currency=choose(b.currency,currencies),rows=parseBatch(text(b.csv,50000,true));
   check(batchTotals(rows).debit===b.debit,"Check the total including simulated fees.");
   const id=(await one("INSERT INTO business_books.batches(company,label,currency,actor,branch,department) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",text(b.label,70,true),currency,actor,text(b.branch,100),text(b.department,80)))!.id as string;
   for(const [i,r] of rows.entries()){
     const payee=await beneficiary(ctx,r.label);
     check(await one(`INSERT INTO business_books.transfers(company,batch,payee,position,category,reference,amount,fee,method)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING id`,id,payee,i,r.category,r.reference,r.amount,r.fee,r.method),"A payment reference has already been used.",409);
   }
   return id;
 }
 check(uuid(b.id));
 const batch=await one("SELECT * FROM business_books.batches WHERE company=$1 AND id=$2 FOR UPDATE",b.id);
 check(batch&&batch.state!=="cancelled","Refresh this batch.",409);
 const rows=(await db.query(`SELECT t.id,t.payee,p.label,t.amount::float8,t.fee::float8,t.state,t.method,t.revision FROM business_books.transfers t
  JOIN business_books.payees p ON p.company=t.company AND p.id=t.payee WHERE t.company=$1 AND t.batch=$2 FOR UPDATE OF t`,[company,b.id])).rows;
 const debit=batchTotals(rows.map(r=>({amount:r.amount,fee:r.fee}))).debit;
 const approve=(sign:boolean)=>signoff(ctx,batch.id,"batch",batch.actor,batch.currency,debit,sign,rows.map(r=>({method:r.method,branch:batch.branch,department:batch.department})));
 if(op==="batchCancel"){
   check((cashier(role)||actor!==batch.actor)&&rows.every(r=>r.state==="ready"),"Only unstarted batches can be cancelled.");
   await one("INSERT INTO business_books.reviews(company,subject,version,actor,role,kind,value,note) VALUES($1,$2,-1,$3,$4,'cancel',$5,$6)",b.id,actor,role,debit,text(b.reason,240,true));
   await one("UPDATE business_books.batches SET state='cancelled' WHERE company=$1 AND id=$2",b.id);
 }else if(op==="batchReview"){
   for(const r of rows.filter(x=>x.state==="ready"||x.state==="failed"))check(await beneficiary(ctx,r.label)===r.payee);
   if(await approve(true))await one("UPDATE business_books.batches SET state='approved' WHERE company=$1 AND id=$2",b.id);
 }else{
   finance();
   check(batch.state==="approved"&&Array.isArray(b.rows)&&b.rows.length&&b.rows.length<=rows.length);
   const seen=new Set();
   if(b.rows.some(x=>rows.find(r=>r.id===data(x).id)?.state!=="pending")){await checkPayoutRelease(ctx);await approve(false);}
   for(const item of b.rows){
     const x=data(item),r=rows.find(r=>r.id===x.id);
     check(r&&r.revision===x.revision&&!seen.has(r.id)&&r.state!=="confirmed","Refresh the outstanding rows.",409);
     seen.add(r.id);
     const adapter=developmentAdapter(r.method);
     if(r.state!=="pending")check(await beneficiary(ctx,r.label)===r.payee,"Beneficiary changed.");
     const reason=text(x.reason,240,r.state!=="ready");
     const outcome=r.state==="pending"?adapter.resolve!(x.scenario):adapter.start(x.scenario);
     await one("UPDATE business_books.transfers SET state=$3,revision=revision+1 WHERE company=$1 AND id=$2",r.id,outcome);
     await one("INSERT INTO business_books.transfer_events(company,transfer,revision,actor,outcome,reason) VALUES($1,$2,$3,$4,$5,$6)",r.id,r.revision+1,actor,outcome,reason);
   }
 }
 return b.id;
}
