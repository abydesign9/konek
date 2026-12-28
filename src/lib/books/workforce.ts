import {inspectRoster,type Candidate} from "./routing";
import {allocate,signoff,checkPayoutRelease} from "./settlements";
import type {Context} from "./operations";
import {check,integer,currencies,salary} from "./math";
import {today,cashier,reviewer} from "./model";
import {text,uuid,data,date,choose} from "./inputs";
import {encryptJson,decryptJson} from "@/lib/crypto/pii";
import {developmentAdapter} from "@/lib/payments/development";
import {syntheticBooks} from "./synthetic";
import type {Profile,Worker} from "./workflows";

const aad=(company:string,employee:string,version:number)=>["employment",company,employee,version].join(":");
export async function readWorkforce(db:Context["db"],company:string,role:string,lab:boolean){
 const rows=async(sql:string)=>(await db.query(sql,[company])).rows;
 const profiles=cashier(role)?await rows(`SELECT e.id,e.full_name,e.department,e.status,coalesce(p.state,'active') AS state,
   coalesce(p.version,0) AS version,p.profile FROM business_employees e LEFT JOIN business_books.employment p ON p.company=$1 AND p.employee=e.id
   WHERE e.business_account_id=$1 ORDER BY e.full_name`):[];
 const workers:Worker[]=profiles.map(row=>({...row,profile:row.profile?decryptJson<Profile>(row.profile,aad(company,row.id,row.version)):undefined}));
 return {workers,
  rosters:lab&&cashier(role)?(await rows("SELECT id,roster FROM business_books.pay_cycles WHERE company=$1 AND roster IS NOT NULL")).map(r=>{
    const version=decryptJson<{original:string;submitted?:string}>(r.roster,["roster",company,r.id].join(":"));
    return {id:r.id,source:version.submitted??version.original,original:version.submitted?version.original:undefined};
  }):[],
  history:cashier(role)?await rows("SELECT employee,version,state,created_at FROM business_books.employment_history WHERE company=$1 ORDER BY created_at DESC"):[],
  compensation:cashier(role)?await rows("SELECT id,employee,effective::text,currency,salary::float8,allowances::float8,rate FROM business_books.compensation WHERE company=$1 ORDER BY effective DESC"):[],
  cycles:lab&&reviewer(role)?await rows("SELECT id,period,frequency,actor,starts::text,ends::text,due::text,currency,available::float8,state,reason FROM business_books.pay_cycles WHERE company=$1 ORDER BY starts DESC"):[],
  attempts:lab&&reviewer(role)?await rows("SELECT document,plan,outcome,created_at FROM business_books.pay_attempts WHERE company=$1 ORDER BY created_at DESC"):[]
 };
}
export async function workforce(ctx:Context){
 const {db,op,b,actor,role,company,one}=ctx;
 const finance=()=>check(cashier(role),"Finance access required.",403);
 if(["employment","employmentState","compensation"].includes(op)){
   finance();check(uuid(b.id));
   const e=await one(`SELECT id,status FROM business_employees WHERE business_account_id=$1 AND id=$2 FOR UPDATE`,b.id);
   check(e,"Select an employee in this business.");
   const p=await one("SELECT * FROM business_books.employment WHERE company=$1 AND employee=$2 FOR UPDATE",b.id);
   check(p?.state!=="offboarded","Offboarded profiles are historical.");
   if(op==="compensation"){
     check(e.status==="active"&&p?.state==="active","Complete the active profile first.");
     const effective=date(b.effective);
     const profile=decryptJson<Profile>(p.profile,aad(company,b.id,p.version));
     check(effective>=profile.started&&!await one("SELECT 1 FROM business_books.compensation WHERE company=$1 AND employee=$2 AND effective>=$3",b.id,effective),
       "Pay changes must follow the start date and latest compensation.");
     await one(`INSERT INTO business_books.compensation(company,employee,author,effective,salary,allowances,currency,rate)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,b.id,actor,effective,integer(b.base,9e12,1),integer(b.allowances),choose(b.currency,currencies),integer(b.rate,10000));
     return b.id;
   }
   check(role==="owner","Only the owner can edit employment records.",403);
   check((p?.version??0)===b.version,"Refresh the employee profile.",409);
   const version=integer(b.version,100000)+1;
   let profile:Profile,state:string;
   if(op==="employment"){
     check(e.status==="active"&&(!p||p.state==="active"));
     profile={email:text(b.email,254,true),title:text(b.title,100,true),branch:text(b.branch,80),employment:choose(b.employment,["Permanent","Part time","Contract","Intern"]),
       started:date(b.started),emergency:text(b.emergency,150),notes:text(b.notes,500)};
     check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(profile.email),"Check the work email.");
     if(p)check(decryptJson<Profile>(p.profile,aad(company,b.id,p.version)).started===profile.started,"Employment start date cannot be rewritten.");
     state="active";
   }else{
     check(p,"Save an employment profile first.");
     profile=decryptJson<Profile>(p.profile,aad(company,b.id,p.version));
     state=choose(b.state,["active","suspended","offboarded"]);
     check(state!==p.state,"Employee already has this status.");
     await one("UPDATE business_employees SET status=$3,updated_at=now() WHERE business_account_id=$1 AND id=$2",b.id,state==="active"?"active":"inactive");
   }
   const encrypted=encryptJson(profile,aad(company,b.id,version));
   await one(`INSERT INTO business_books.employment(company,employee,actor,profile,version,state) VALUES($1,$2,$3,$4,$5,$6)
      ON CONFLICT(company,employee) DO UPDATE SET actor=excluded.actor,profile=excluded.profile,version=excluded.version,state=excluded.state`,b.id,actor,encrypted,version,state);
   await one(`INSERT INTO business_books.employment_history(company,employee,actor,profile,version,state) VALUES($1,$2,$3,$4,$5,$6)`,b.id,actor,encrypted,version,state);
   return b.id;
 }
 check(await syntheticBooks(db),"Payroll batches require the isolated lab.",403);
 if(op==="payCycle"){
   finance();
   const starts=date(b.starts),ends=date(b.ends),due=date(b.due),currency=choose(b.currency,currencies);
   const frequency=choose(b.frequency,["Monthly","Weekly","Biweekly","Custom"]);
   const days=(Date.parse(ends)-Date.parse(starts))/86400000+1;
   check(days>0&&days<=366&&due>=ends&&
     (frequency==="Monthly"?starts.endsWith("-01")&&starts.slice(0,7)===ends.slice(0,7)&&new Date(Date.parse(ends)+86400000).getUTCDate()===1:
      frequency==="Custom"||days===(frequency==="Weekly"?7:14)),"Review the cycle dates and frequency.");
   const period=frequency==="Monthly"?starts.slice(0,7):starts+" to "+ends;
   const available=integer(b.available,9e12,1);
   check(Array.isArray(b.rows)&&b.rows.length>0&&b.rows.length<=100,"Choose 1 to 100 employees.");
   const cycle=await one(`INSERT INTO business_books.pay_cycles(company,actor,period,frequency,due,starts,ends,currency,available,state)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,'draft') RETURNING id`,actor,period,frequency,due,starts,ends,currency,available);
   const candidates:Candidate[]=[],source=text(b.roster,30000);
   const original=text(b.originalRoster,30000);
   if(original){
     check(!!source&&!/\u0000/.test(original),"Attach the corrected roster with the original upload.");
     inspectRoster(original,[]);
   }
   let total=0;
   for(const raw of b.rows){
     const line=data(raw);
     check(uuid(line.employee)&&uuid(line.compensation));
     const emp=await one(`SELECT e.full_name,e.department,h.version,h.profile,p.label,c.id,c.salary::float8,c.allowances::float8,c.currency,p.id AS payee
       FROM business_employees e JOIN business_books.employment h ON h.employee=e.id AND h.company=$1 AND h.state='active'
       JOIN business_books.payees p ON p.company=$1 AND p.kind='employee' AND p.subject=e.id AND p.state='approved'
       JOIN business_books.compensation c ON c.company=$1 AND c.employee=e.id AND c.effective<=$3
       WHERE e.business_account_id=$1 AND e.id=$2 AND e.status='active' ORDER BY c.effective DESC LIMIT 1 FOR SHARE OF e`,line.employee,ends);
     check(emp&&emp.id===line.compensation&&emp.currency===currency,"Review employment, compensation and approved test beneficiaries.");
     check(!await one(`SELECT 1 FROM business_books.documents d LEFT JOIN business_books.pay_cycles c ON c.company=d.company AND c.id=d.payroll_cycle
       WHERE d.company=$1 AND d.kind='payroll' AND d.body->>'employee'=$2 AND d.state<>'rejected' AND
       (c.starts<=$4::date AND c.ends>=$3::date OR c.id IS NULL AND (d.body->>'period') BETWEEN left($3::text,7) AND left($4::text,7))`,line.employee,starts,ends),
       "An employee already has a pay record for this period.",409);
     const awards=await allocate(ctx,line.employee,currency,due,line.awards??[]);
     const bonus=integer(line.bonus??0),incentive=integer(integer(line.incentive??0)+awards.reduce((n,x)=>n+x.amount,0)),overtime=integer(line.overtime??0),
       deductions=integer(line.deductions??0),statutory=integer(line.statutory??0),employer=integer(line.employer??0);
     let reimbursement=0;
     const claims=line.claims??(line.claimId?[{id:line.claimId,amount:line.reimbursement}]:[]);
     check(Array.isArray(claims)&&claims.length<=30,"Choose up to 30 claims.");
     const claimAmounts:Record<string,number>={};
     for(const entry of claims){
       const {id,amount}=data(entry);
       check(uuid(id)&&!Object.hasOwn(claimAmounts,id),"Choose each reimbursement only once.");
       const claim=await one(`SELECT (total-paid)::float8 AS remaining FROM business_books.documents d
         WHERE d.company=$1 AND d.id=$2 AND d.kind='expense' AND d.state='issued' AND d.currency=$3 AND d.claim_reviewer IS NOT NULL
           AND d.body->>'employee'=$4 AND d.body->>'claim'='true' AND NOT d.disputed AND d.total>d.paid
           AND NOT EXISTS(SELECT 1 FROM business_books.payment_plans p WHERE p.company=d.company AND p.document=d.id AND p.state IN ('review','approved','pending','confirmed'))
           AND NOT EXISTS(SELECT 1 FROM business_books.documents s WHERE s.company=d.company AND s.kind='payroll' AND s.state<>'rejected' AND (s.body->>'claimId'=d.id::text OR (s.body->'claimAmounts') ? d.id::text))
           FOR UPDATE`,id,currency,line.employee);
       check(claim&&claim.remaining===amount,"Review the approved reimbursement and outstanding balance.",409);
       claimAmounts[id]=claim.remaining;
       reimbursement=integer(reimbursement+claim.remaining);
     }
     check(reimbursement===(line.reimbursement??0),"Check the reimbursement total.");
     const amount=salary(emp.salary,emp.allowances,bonus+overtime,incentive,deductions+statutory);
     amount.net=integer(amount.net+reimbursement);
     total=integer(total+amount.net);
     const serial=await one("UPDATE business_books.config SET serial_no=serial_no+1 WHERE company=$1 RETURNING serial_no");
     const business=await one("SELECT legal_name,brand_name FROM business_accounts WHERE id=$1");
     const profile=decryptJson<Profile>(emp.profile,aad(company,line.employee,emp.version));
     candidates.push({employee:line.employee,email:profile.email,beneficiary:emp.label,eligible:true});
     const body={workBranch:profile.branch,company:business!.legal_name,brand:business!.brand_name||business!.legal_name,contact:emp.full_name,employee:line.employee,
       department:emp.department,awards,period,claimId:claims.length===1?Object.keys(claimAmounts)[0]:undefined,claimAmounts,reimbursement,base:emp.salary,allowances:emp.allowances,bonus,incentive,overtime,deductions,statutory,employer,gross:amount.gross,
       payee:emp.payee,compensation:emp.id,lines:[],net:amount.net,subtotal:amount.net,tax:0,taxRate:0,commission:0,delivery:0,extra:0,discount:0,deposit:0,
       agent:"",template:"Classic",notes:"Simulated payroll. No money moved.",issuer:"",terms:"",reference:"Isolated test cycle"};
     const doc=await one(`INSERT INTO business_books.documents(company,kind,number,currency,total,author,body,due,payroll_cycle,state)
       VALUES($1,'payroll',$2,$3,$4,$5,$6,$7,$8,'calculated') RETURNING id`,"PAY-"+String(serial!.serial_no).padStart(6,"0"),currency,amount.net,actor,body,due,cycle!.id);
     await one(`INSERT INTO business_books.payment_plans(company,document,payee,method,due,amount,author,state)
       VALUES($1,$2,$3,$4,$5,$6,$7,'review')`,doc!.id,emp.payee,developmentAdapter(line.method).method,due,amount.net,actor);
   }
   if(source){
     const matched=inspectRoster(source,candidates);
     check(matched.length===candidates.length&&matched.every(x=>!x.issue),"Resolve roster exceptions and include each employee exactly once.",409);
     await one("UPDATE business_books.pay_cycles SET roster=$3 WHERE company=$1 AND id=$2",cycle!.id,encryptJson(original&&original!==source?{original,submitted:source}:{original:source},["roster",company,cycle!.id].join(":")));
   }
   check(total<=available,"Insufficient test funds.",409);
   return cycle!.id as string;
 }
 check(uuid(b.id));
 const cycle=await one("SELECT *,due::text AS day,ends::text AS last_day FROM business_books.pay_cycles WHERE company=$1 AND id=$2 FOR UPDATE",b.id);
 check(cycle&&cycle.state===b.expectedState,"Refresh the payroll cycle.",409);
 const rows=(await db.query(`SELECT d.id,d.body,d.total::float8,p.id AS plan,p.payee,p.method,p.state
   FROM business_books.documents d JOIN business_books.payment_plans p ON p.company=d.company AND p.document=d.id
   WHERE d.company=$1 AND d.payroll_cycle=$2 ORDER BY d.id FOR UPDATE OF d,p`,[company,b.id])).rows;
 check(rows.length>0);
 const approve=(sign:boolean)=>signoff(ctx,cycle.id,"payroll",cycle.actor,cycle.currency,rows.reduce((n,r)=>n+r.total,0),sign,rows.map(r=>({method:r.method,branch:r.body.workBranch,department:r.body.department})));
 const active=async(row:typeof rows[number])=>{
   const current=await one(`SELECT c.id,e.department,h.profile,h.version FROM business_employees e JOIN business_books.employment h ON h.company=$1 AND h.employee=e.id AND h.state='active'
     JOIN business_books.payees p ON p.company=$1 AND p.subject=e.id AND p.state='approved' AND p.id=$3
     JOIN business_books.compensation c ON c.company=$1 AND c.employee=e.id AND c.effective<=$4
     WHERE e.business_account_id=$1 AND e.id=$2 AND e.status='active' ORDER BY c.effective DESC LIMIT 1 FOR SHARE OF e`,row.body.employee,row.payee,cycle.last_day);
   if(row.body.workBranch!==undefined)check(current&&current.department===row.body.department&&
     decryptJson<Profile>(current.profile,aad(company,row.body.employee,current.version)).branch===row.body.workBranch,
     "Branch or department changed. Cancel and recalculate the cycle.",409);
   if(row.body.awards?.length){
     const awards=await allocate(ctx,row.body.employee,cycle.currency,cycle.day,row.body.awards.map((x:{id:string})=>x.id),row.id);
     check(awards.every((x,i)=>x.amount===row.body.awards[i].amount),"Commission allocation changed.",409);
   }
   const amounts=row.body.claimAmounts??(row.body.claimId?{[row.body.claimId]:row.body.reimbursement}:{});
   for(const [id,amount] of Object.entries(amounts))check(await one(`SELECT 1 FROM business_books.documents WHERE company=$1 AND id=$2 AND state='issued'
     AND total-paid=$3 AND NOT disputed AND body->>'employee'=$4 FOR UPDATE`,id,amount,row.body.employee),
     "Employee claim changed. Review the reimbursement.",409);
   check(current&&current.id===row.body.compensation,"Employee, payee or compensation changed. Review the cycle.",409);
 };
 if(op==="cycleStep"){
   const next=choose(b.next,["review","approved","cancelled"]);
   if(next==="approved"){check(reviewer(role)&&cycle.actor!==actor&&["review","approved"].includes(cycle.state),"Independent approval required.",403);}
   else if(next==="review"){finance();check(cycle.state==="draft"&&actor===cycle.actor);}
   else check((cashier(role)||reviewer(role)&&cycle.actor!==actor)&&(["review","draft"].includes(cycle.state)||cycle.state==="approved"&&rows.every(r=>r.state==="approved")));
   if(next==="approved"&&cycle.state==="approved")check(rows.some(r=>["approved","failed"].includes(r.state)),
     "No remaining payroll rows require a new approval.",409);
   if(next!=="cancelled")for(const row of rows)if(!["confirmed","pending"].includes(row.state))await active(row);
   if(next==="approved"&&!await approve(true))return b.id;
   const reason=next==="cancelled"?text(b.reason,300,true):null;
   await one("UPDATE business_books.pay_cycles SET state=$3,reviewer=$4,reason=$5 WHERE company=$1 AND id=$2",b.id,next,next==="approved"?actor:null,reason);
   // Reapproval records the new decision only. Never reset a previously attempted row.
   if(next!=="review"&&!(next==="approved"&&cycle.state==="approved")){
     await one("UPDATE business_books.documents SET state=$3 WHERE company=$1 AND payroll_cycle=$2",b.id,next==="cancelled"?"rejected":"test_approved");
     await one(`UPDATE business_books.payment_plans SET state=$3,reviewer=$4 WHERE company=$1 AND document IN
       (SELECT id FROM business_books.documents WHERE company=$1 AND payroll_cycle=$2)`,b.id,next==="approved"?"approved":"cancelled",next==="approved"?actor:null);
   }
   return b.id;
 }
 finance();check(cycle.state==="approved"&&cycle.day<=today()&&Array.isArray(b.rows)&&b.rows.length>0,"Check the approved payment date.");
 const seen=new Set();
 if(b.rows.some(x=>rows.find(r=>r.id===data(x).id)?.state!=="pending")){
   await checkPayoutRelease(ctx);
   check(rows.reduce((n,x)=>integer(n+x.total),0)<=Number(cycle.available),"Insufficient test funds.",409);
   await approve(false);
 }
 for(const value of b.rows){
   const entry=data(value),row=rows.find(r=>r.id===entry.id);
   check(row&&!seen.has(row.id)&&row.state===entry.expected&&["approved","failed","pending"].includes(row.state),"Choose only outstanding eligible rows.",409);
   seen.add(row.id);
   const method=developmentAdapter(row.method);
   const before=await one("SELECT count(*)::int AS n FROM business_books.pay_attempts WHERE company=$1 AND document=$2",row.id);
   check(entry.attempts===before?.n,"Attempt history changed.",409);
   let outcome:string;
   if(row.state==="pending"){check(method.resolve);outcome=method.resolve(entry.scenario);}
   else{await active(row);outcome=method.start(entry.scenario);}
   await one("INSERT INTO business_books.pay_attempts(company,document,actor,plan,outcome) VALUES($1,$2,$3,$4,$5)",row.id,actor,row.plan,outcome);
   await one("UPDATE business_books.payment_plans SET state=$3 WHERE company=$1 AND id=$2",row.plan,outcome);
 }
 return b.id;
}
