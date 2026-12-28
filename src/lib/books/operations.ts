import {oversight,readOversight} from "./oversight";
import {settlements,readPeople} from "./settlements";
import type {Pool,QueryResultRow} from "pg";
import {cashier,editor,reviewer,today,type Doc,type Item} from "./model";
import {uuid,text,date,choose,type Data} from "./inputs";
import {integer,portion,check,currencies} from "./math";
import {categories,mainStock,type Operations} from "./workflows";
import {outstanding} from "./balances";
import {syntheticBooks} from "./synthetic";
import {readWorkforce,workforce} from "./workforce";
import {developmentAdapter} from "@/lib/payments/development";

type DB=Pick<Pool,"query">;
type One=(q:string,...args:unknown[])=>Promise<QueryResultRow|undefined>;
export type Context={db:DB;company:string;actor:string;role:string;key:string;b:Data;op:string;one:One;item:(id:unknown)=>Promise<Item>;document:(id:unknown)=>Promise<Doc>};
export const unresolved=(one:One,id:string)=>one(`SELECT 1 FROM business_books.fulfilments f WHERE f.company=$1 AND f.document=$2
 AND f.kind='supplier_return' AND NOT EXISTS(SELECT 1 FROM business_books.return_decisions r WHERE r.company=$1 AND r.movement=f.request)`,id);
export async function readOperations(db:DB,scope:{company:string;actor:string},role:string,lab:boolean):Promise<Operations>{
 const rows=async(sql:string)=>(await db.query(sql,[scope.company])).rows;
 const privileged=reviewer(role);
 return {
  oversight:await readOversight(db,scope,role,lab),
  people:lab&&privileged?await readPeople(db,scope.company):undefined,
  ...await readWorkforce(db,scope.company,role,lab),
  cardExpenses:cashier(role)?await rows(`SELECT t.id,t.provider_ref AS reference,t.amount_minor::float8 AS amount,t.currency,
    t.merchant_name AS merchant,(t.created_at AT TIME ZONE 'UTC')::date::text AS day FROM business_card_transactions t
    JOIN business_cards c ON c.id=t.business_card_id WHERE c.business_account_id=$1 AND t.status='settled' AND t.amount_minor>0 AND
    NOT EXISTS(SELECT 1 FROM business_books.documents d WHERE d.company=$1 AND d.kind='expense' AND d.state<>'rejected'
      AND upper(btrim(t.provider_ref)) IN (upper(d.origin_ref),upper(d.body->>'reference'))) ORDER BY t.created_at DESC LIMIT 100`):[],
  checks:await rows("SELECT item,kind,origin,destination,quantity,delta,cost::float8,remaining,reference,reason,created_at FROM business_books.stock_checks WHERE company=$1 ORDER BY created_at DESC"),
  returns:await rows("SELECT movement,resolution,reference,amount::float8 FROM business_books.return_decisions WHERE company=$1"),
  projects:await rows("SELECT id,name,customer,manager,starts::text,ends::text,currency,contract::float8,budget::float8,notes,closed_at FROM business_books.projects WHERE company=$1 ORDER BY starts DESC"),
  budgets:await rows("SELECT id,month::text,category,currency,amount::float8 FROM business_books.budgets WHERE company=$1 ORDER BY month DESC"),
  categories:[...categories,...(await rows("SELECT DISTINCT category FROM business_books.budgets WHERE company=$1")).map(r=>r.category).filter(x=>!categories.includes(x))],
  evidence:privileged||editor(role)?(await db.query(`SELECT id,entity,kind,bytes,mime,created_at FROM business_books.evidence
    WHERE company=$1 AND (kind<>'employee' OR $2) AND ($3 OR actor=$4 OR kind='item') ORDER BY created_at DESC`,[scope.company,cashier(role),privileged,scope.actor])).rows:[],
  payees:lab&&privileged?await rows("SELECT id,subject,kind,label,actor,state FROM business_books.payees WHERE company=$1 ORDER BY created_at DESC"):[],
  plans:lab&&privileged?await rows("SELECT id,document,payee,state,author,amount::float8,due::text,method FROM business_books.payment_plans WHERE company=$1 ORDER BY created_at DESC"):[]
 };
}

export async function operations(ctx:Context):Promise<string|undefined>{
 const result=await settlements(ctx)??await oversight(ctx);if(result)return result;
 const {actor,role,b,op,one,document,item,db}=ctx;
 const finance=()=>check(cashier(role),"Finance access required.",403);
 const edit=()=>check(editor(role),"Editing access required.",403);
 const ref=()=>text(b.reference,100,true).toUpperCase();
 if(["employment","employmentState","compensation","payCycle","cycleStep","cyclePay"].includes(op))return workforce(ctx);
 if(op==="stockCheck"){
   finance();
   const i=await item(b.id);
   check(!i.archived&&i.kind==="stock"&&i.stock_version===b.version,"Refresh the stock balance first.",409);
   const kind=choose(b.kind,["opening","count","adjustment","damage","transfer","policy","shortage"]);
   const locations={...i.locations};
   const location=(v:unknown)=>{
     const s=text(v,70,true).toUpperCase();
     check(/^[A-Z0-9][A-Z0-9 ./_-]*$/.test(s),"Choose a short location name.");return s;
   };
   const origin=location(b.origin||"MAIN"),dest=kind==="transfer"?location(b.destination):"";
   const current=origin==="MAIN"?mainStock(i):locations[origin]??0;
   const free=current-(origin==="MAIN"?i.reserved:0);
   let policy=!!i.backorders,delta=0,cost=0;
   const n=kind==="policy"?0:integer(b.quantity,100000000,kind==="count"?0:1);
   if(kind==="opening")check(!i.quantity&&!i.reserved&&!await one("SELECT 1 FROM business_books.movements WHERE company=$1 AND item=$2",i.id)&&
     !await one("SELECT 1 FROM business_books.stock_checks WHERE company=$1 AND item=$2 AND delta<>0",i.id),"Opening stock has already been established.",409);
   if(kind==="policy"){check(typeof b.enabled==="boolean");policy=b.enabled;}
   else if(kind==="shortage"){check(policy&&n>free,"Shortage tracking is off or enough stock is available.");}
   else if(kind==="transfer"){
     check(dest!==origin&&n<=free,"Check the available quantity and both locations.");
     if(origin!=="MAIN")locations[origin]=current-n;
     if(dest!=="MAIN")locations[dest]=integer((locations[dest]??0)+n,2e9);
   }else{
     delta=kind==="count"?n-current:kind==="damage"||kind==="adjustment"&&b.decrease===true?-n:n;
     check(delta>=-free,"Reserved or unavailable stock cannot be removed.",409);
     if(delta>0)cost=integer(delta*integer(b.unitCost));
     if(delta<0)cost=-portion(i.valuation,-delta,i.quantity);
     if(origin!=="MAIN")locations[origin]=integer(current+delta,2e9);
   }
   for(const name of Object.keys(locations))if(!locations[name])delete locations[name];
   check(Object.keys(locations).length<=100,"Too many stock locations.");
   const remaining=integer(i.quantity+delta,2e9);
   await one("UPDATE business_books.items SET quantity=$3,valuation=$4,locations=$5,backorders=$6 WHERE company=$1 AND id=$2",
     i.id,remaining,integer(i.valuation+cost),locations,policy);
   await one(`INSERT INTO business_books.stock_checks(company,item,actor,kind,origin,destination,quantity,delta,cost,remaining,reference,reason)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,i.id,actor,kind,origin,dest,n,delta,cost,remaining,ref(),text(b.reason,300,true));
   return i.id;
 }
 if(op==="purchaseStage"){
   edit();const po=await document(b.id);
   check(po.kind==="purchase"&&!po.closed_at&&b.expectedState===po.state,"Review the current purchase order.",409);
   const action=choose(b.next,["submit","sent","cancel","close"]);
   const bill=await one("SELECT id,state,total-paid-credited AS balance FROM business_books.documents WHERE company=$1 AND source=$2 AND kind='bill' AND state<>'rejected'",po.id);
   if(action==="submit"){
     check(po.state==="draft"&&po.due>=today()&&await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived",po.contact),"Check the draft date and supplier.");
     await one("UPDATE business_books.documents SET state='pending' WHERE company=$1 AND id=$2",po.id);
   }else if(action==="cancel"){
     check(!bill&&po.delivery==="open"&&["draft","pending","approved"].includes(po.state),"This order has linked activity.");
     if(po.state==="approved")finance();
     await one("UPDATE business_books.documents SET state='cancelled',cancelled_reason=$3 WHERE company=$1 AND id=$2",po.id,text(b.reason,300,true));
   }else if(action==="sent"){
     check(po.state==="approved"&&!po.sent_at,"Order already sent or awaiting approval.");
     await one("UPDATE business_books.documents SET sent_at=now() WHERE company=$1 AND id=$2",po.id);
   }else{
     finance();check(po.state==="approved"&&po.delivery==="received"&&bill?.state==="issued"&&Number(bill.balance)===0&&!await unresolved(one,po.id),"Resolve the receipts, bill and any returns first.");
     await one("UPDATE business_books.documents SET closed_at=now() WHERE company=$1 AND id=$2",po.id);
   }
   return po.id;
 }
 if(op==="resolveReturn"){
   finance();const po=await document(b.id);
   check(po.kind==="purchase"&&po.state==="approved"&&!po.closed_at&&uuid(b.movement));
   const m=await one(`SELECT item,quantity,cost::float8 FROM business_books.fulfilments f WHERE company=$1 AND document=$2 AND request=$3 AND kind='supplier_return'
     AND NOT EXISTS(SELECT 1 FROM business_books.return_decisions WHERE company=$1 AND movement=f.request)`,po.id,b.movement);
   check(m,"Return already resolved or unavailable.",409);
   const i=await item(m.item),resolution=choose(b.resolution,["replacement","credit"]);
   let amount=0;
   if(resolution==="replacement"){
     if(i.kind==="stock"){
       check(!i.archived,"Restore this item before receiving a replacement.");
       await one("UPDATE business_books.items SET quantity=$3,valuation=$4 WHERE company=$1 AND id=$2",i.id,integer(i.quantity+m.quantity,2e9),integer(i.valuation+m.cost));
       await one("INSERT INTO business_books.movements(company,document,item,quantity,cost,kind) VALUES($1,$2,$3,$4,$5,'replacement')",po.id,i.id,m.quantity,m.cost);
     }
   }else{
     const bill=await one("SELECT id,(total-paid-credited)::float8 AS balance FROM business_books.documents WHERE company=$1 AND source=$2 AND kind='bill' AND state IN ('pending','issued') FOR UPDATE",po.id);
     const priorCredits=await one(`SELECT coalesce(sum(r.amount),0)::float8 AS total FROM business_books.return_decisions r
       JOIN business_books.fulfilments f ON f.company=r.company AND f.request=r.movement WHERE r.company=$1 AND f.document=$2`,po.id);
     const line=po.body.lines.find(l=>l.item===m.item)!;
     const previous=await one(`SELECT coalesce(sum(f.quantity),0)::int AS qty FROM business_books.fulfilments f
       JOIN business_books.return_decisions r ON r.company=f.company AND r.movement=f.request
       WHERE f.company=$1 AND f.document=$2 AND f.item=$3 AND r.resolution='credit'`,po.id,m.item);
     const prior=Number(previous?.qty??0),net=line.price*line.quantity-line.discount;
     amount=portion(net,prior+m.quantity,line.quantity)-portion(net,prior,line.quantity);
     check(amount>0&&amount===b.amount&&amount<=(bill?.balance??po.total-Number(priorCredits?.total??0)),"Check the net line credit against the remaining bill. Review paid amounts and tax separately.",409);
     if(bill)await one("UPDATE business_books.documents SET credited=credited+$3 WHERE company=$1 AND id=$2",bill.id,amount);
   }
   await one(`INSERT INTO business_books.return_decisions(company,movement,actor,resolution,reference,amount)
     VALUES($1,$2,$3,$4,$5,$6)`,b.movement,actor,resolution,ref(),amount);
   return po.id;
 }
 if(op==="project"){
   edit();const name=text(b.name,100,true),currency=choose(b.currency,currencies);
   check(uuid(b.customer)&&await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND kind='customer' AND NOT archived",b.customer),"Choose a current customer.");
   check(uuid(b.manager)&&await one("SELECT 1 FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active'",b.manager),"Choose an active project owner.");
   check(!await one("SELECT 1 FROM business_books.documents WHERE company=$1 AND lower(project)=lower($2) AND (project<>$2 OR currency<>$3 OR (kind IN ('invoice','order','quote') AND contact<>$4))",name,currency,b.customer),"Project label belongs to another party or currency.");
   const starts=date(b.starts),ends=date(b.ends);check(ends>=starts,"Check the project dates.");
   const row=await one(`INSERT INTO business_books.projects(company,name,customer,manager,starts,ends,currency,contract,budget,notes,author)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,name,b.customer,b.manager,starts,ends,currency,integer(b.contract,9e12,1),integer(b.budget),text(b.notes,600),actor);
   return row!.id;
 }
 if(op==="projectStage"){
   finance();check(uuid(b.id)&&typeof b.close==="boolean");
   const job=await one("SELECT name FROM business_books.projects WHERE company=$1 AND id=$2 AND (closed_at IS NULL)=$3",b.id,b.close);
   check(job,"Project status changed.",409);
   if(b.close)check(!await one(`SELECT 1 FROM business_books.documents WHERE company=$1 AND project=$2 AND
     (state IN ('pending','draft','confirmed','ready','processing','procurement') OR disputed OR
     (state='issued' AND (total>paid+credited OR (kind='invoice' AND delivery<>'delivered'))) OR
     (kind='purchase' AND state='approved' AND closed_at IS NULL) OR repeat_state IN ('active','paused') OR next_expense IS NOT NULL)`,job.name),"Resolve open work and balances before closing.",409);
   await one("UPDATE business_books.projects SET closed_at=CASE WHEN $3 THEN now() ELSE NULL END WHERE company=$1 AND id=$2",b.id,b.close);
   return b.id;
 }
 if(op==="budget"){
   finance();const month=date(b.month);check(month.endsWith("-01"));
   const result=await one("INSERT INTO business_books.budgets(company,month,category,currency,amount,actor) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",month,text(b.category,60,true),choose(b.currency,currencies),integer(b.amount,9e12,1),actor);
   return result!.id;
 }
 if(["proposePayee","reviewPayee","planPayment","paymentDecision"].includes(op)){
   check(await syntheticBooks(db),"Available only in the isolated payment lab.",403);
   return paymentOperation(ctx);
 }
}

async function paymentOperation({role,actor,b,op,one,document}:Context){
 const review=()=>check(reviewer(role),"A reviewer is required.",403);
 const finance=()=>check(cashier(role),"Finance access required.",403);
 const eligible=async(kind:string,id:string)=>kind==="supplier"?one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND kind='supplier' AND NOT archived",id):
   one("SELECT 1 FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active' AND NOT EXISTS(SELECT 1 FROM business_books.employment WHERE company=$1 AND employee=$2 AND state<>'active') FOR SHARE",id);
 if(op==="proposePayee"){
   finance();const kind=choose(b.kind,["supplier","employee"]);
   check(uuid(b.id)&&await eligible(kind,b.id),"Choose an active record.");
   const label=text(b.label,60,true);
   check(/^TEST-[A-Z][A-Z0-9-]{2,48}$/.test(label),"Use a synthetic reference beginning TEST-.");
   await one("INSERT INTO business_books.payees(company,subject,kind,label,actor,state) VALUES($1,$2,$3,$4,$5,'pending')",b.id,kind,label,actor);
   return b.id;
 }
 if(op==="reviewPayee"){
   review();check(uuid(b.id)&&typeof b.approve==="boolean");
   const p=await one("SELECT * FROM business_books.payees WHERE company=$1 AND id=$2 AND state='pending' FOR UPDATE",b.id);
   check(p&&p.actor!==actor,"A different reviewer must decide this request.",403);
   if(b.approve){
     check(await eligible(p.kind,p.subject),"Record inactive.");
     check(!await one(`SELECT 1 FROM business_books.payment_plans t JOIN business_books.payees a ON a.company=t.company AND a.id=t.payee
       WHERE a.company=$1 AND a.subject=$2 AND t.state IN ('review','approved','pending')`,p.subject),"Resolve active payment tests first.");
     await one("UPDATE business_books.payees SET state='retired' WHERE company=$1 AND subject=$2 AND state='approved'",p.subject);
   }
   await one("UPDATE business_books.payees SET state=$3,reviewer=$4 WHERE company=$1 AND id=$2",b.id,b.approve?"approved":"rejected",actor);
   return p.subject as string;
 }
 const d=await document(b.id);
 check(!d.payroll_cycle&&(d.kind==="bill"||d.kind==="expense"&&d.body.claim||d.kind==="payroll"),"Choose a payable outside a payroll cycle.");
 const subject=d.kind==="bill"?d.contact:d.body.employee;
 const valid=async()=>{
   check(d.state==="issued"&&!d.disputed&&outstanding(d)>0&&subject,"Choose an approved outstanding balance.",409);
   if(d.body.claim)check(!await one(`SELECT 1 FROM business_books.documents WHERE company=$1 AND kind='payroll' AND state<>'rejected'
     AND (body->>'claimId'=$2 OR (body->'claimAmounts') ? $2)`,d.id),"This claim is already in a payroll test.",409);
   if(d.kind==="bill"&&d.source)check(!await unresolved(one,d.source),"Resolve supplier returns first.",409);
   const person=await one("SELECT id,kind FROM business_books.payees WHERE company=$1 AND subject=$2 AND state='approved'",subject);
   check(person&&await eligible(person.kind,subject),"Approve an active test beneficiary first.");
   return person.id;
 };
 if(op==="planPayment"){
   finance();const payee=await valid(),due=date(b.due),method=developmentAdapter(b.method).method;
   check(due>=today()&&b.amount===outstanding(d)&&payee===b.payee,"Review the due date, amount and beneficiary.",409);
   await one(`INSERT INTO business_books.payment_plans(company,document,payee,amount,due,author,method,state)
     VALUES($1,$2,$3,$4,$5,$6,$7,'review')`,d.id,payee,b.amount,due,actor,method);
   return d.id;
 }
 check(uuid(b.plan));
 const p=await one("SELECT *,due::text AS day FROM business_books.payment_plans WHERE company=$1 AND document=$2 AND id=$3 FOR UPDATE",d.id,b.plan);
 check(p&&p.state===b.expectedState,"Review the latest test payment.",409);
 let state:string,by=p.reviewer;
 if(b.step==="cancel"){
   finance();check(["review","approved"].includes(p.state));state="cancelled";
 }else if(p.state==="review"){
   review();check(p.author!==actor,"A different reviewer is required.",403);
   state=choose(b.step,["approved","rejected"]);by=actor;
 }else{
   finance();check(p.due&&p.day<=today()&&["approved","pending"].includes(p.state),"This payment cannot run yet.",409);
   const method=developmentAdapter(p.method);
   if(p.state==="pending"){check(method.resolve);state=method.resolve(b.step);}
   else state=method.start(b.step);
 }
 if(!["rejected","cancelled","failed"].includes(state))check(await valid()===p.payee&&Number(p.amount)===outstanding(d),"Balance or payee changed.",409);
 await one("UPDATE business_books.payment_plans SET state=$3,reviewer=$4 WHERE company=$1 AND id=$2",p.id,state,by);
 return d.id;
}
