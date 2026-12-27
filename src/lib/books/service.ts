import {parseContacts} from "./importContacts";
import {createHash,randomBytes} from "node:crypto";
import type {Pool} from "pg";
import {withTransaction} from "@/lib/db";
import {check,integer,totals,currencies,portion,salary,BookError} from "./math";
import {editor,reviewer,cashier,today,type Desk,type Doc,type Body,type Item} from "./model";

type DB=Pick<Pool,"query">;
export type Scope={company:string;actor:string};
type Data=Record<string,unknown>;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
function text(v:unknown,max=120,required=false){
  if(v==null)v="";
  check(typeof v==="string"&&v.length<=max&&(!required||v.trim().length>0)&&!/[\x00-\x08\x0b-\x1f]/.test(v),"Check required fields and length.");
  return v.trim();
}
function choose(v:unknown,list:string[]){
  check(typeof v==="string"&&list.includes(v),"Choose a valid option.");return v;
}
function date(v:unknown){
  const s=text(v,10,true);
  check(/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s),"Choose a valid date.");
  return s;
}
function data(v:unknown):Data{
  check(v&&typeof v==="object"&&!Array.isArray(v));return v as Data;
}
const docs="viewed_at,answered_at,link_digest IS NOT NULL AS shared,repeat_state,next_issue::text,series,cycle::text,id,number,kind,currency,contact,source,project,branch,total::float8,paid::float8,state,delivery,disputed,due::text,issued::text,body,author,reviewer";
const products="id,name,sku,unit,kind,currency,price::float8,minimum,quantity,reserved,valuation::float8";
async function access(db:DB,{company,actor}:Scope,write=false){
  check(uuid(company)&&uuid(actor),"Choose a business workspace.",403);
  const {rows:[b]}=await db.query(`SELECT b.legal_name,b.brand_name,b.reg_number,b.owner_user_id FROM business_accounts b
    JOIN users u ON u.id=b.owner_user_id JOIN users a ON a.id=$2 WHERE b.id=$1 AND b.kyb_status='verified'
    AND u.status='active' AND a.status='active' AND identity_tier(u)>=1 AND identity_tier(a)>=1 FOR SHARE OF b,u,a`,[company,actor]);
  check(b,"An active verified business and personal account are required.",403);
  const role:string=b.owner_user_id===actor?"owner":(await db.query("SELECT role FROM business_team_members WHERE business_account_id=$1 AND user_id=$2 AND status='active' FOR SHARE",[company,actor])).rows[0]?.role;
  check(editor(role)||reviewer(role)||role==="finance_viewer","Your role cannot open financial records.",403);
  if(write){
    await db.query("INSERT INTO business_books.config(company) VALUES($1) ON CONFLICT DO NOTHING",[company]);
    await db.query("SELECT 1 FROM business_books.config WHERE company=$1 FOR UPDATE",[company]);
  }
  const config=(await db.query("SELECT preferences,plan FROM business_books.config WHERE company=$1",[company])).rows[0];
  if(write){
    check(config.plan==="standard","New entries are paused. History remains available.",403);
    check(!(await db.query("SELECT 1 FROM ops_restrictions WHERE company=$1 AND released_by IS NULL AND restriction IN ('all','invoices','payroll')",[company])).rowCount,"New entries are paused by operations.",403);
  }
  return {role,name:String(b.legal_name),brand:String(b.brand_name||b.legal_name),registration:String(b.reg_number||""),preferences:config?.preferences??{},plan:config?.plan??"standard"};
}

export async function read(scope:Scope):Promise<Desk>{
  return withTransaction(async db=>{
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    const a=await access(db,scope);
    const rows=async(sql:string)=>(await db.query(sql,[scope.company])).rows;
    const finance=cashier(a.role)||a.role==="approver";
    const filter=finance?"":" AND kind<>'payroll'";
    const documents=await rows("SELECT "+docs+" FROM business_books.documents WHERE company=$1"+filter+" ORDER BY created_at DESC");
    const payments=await rows(`SELECT id,document,receipt_no::text,balance_after::float8,issuer_role,reference,amount::float8,method,created_at,reversed_at,reason FROM business_books.payments
      WHERE company=$1 AND document IN (SELECT id FROM business_books.documents WHERE company=$1${filter}) ORDER BY created_at DESC`);
    return {...a,actor:scope.actor,documents,payments,
      contacts:await rows("SELECT id,xmin::text AS version,kind,name,details,archived FROM business_books.contacts WHERE company=$1 ORDER BY name"),
      items:await rows("SELECT "+products+" FROM business_books.items WHERE company=$1 ORDER BY name"),
      movements:await rows("SELECT item,document,kind,quantity,cost::float8,created_at FROM business_books.movements WHERE company=$1 ORDER BY created_at DESC"),
      employees:finance?await rows("SELECT id,full_name,department FROM business_employees WHERE business_account_id=$1 AND status='active' ORDER BY full_name"):[],
      history:await rows("SELECT operation,result,created_at FROM business_books.actions WHERE company=$1 ORDER BY created_at DESC LIMIT 100")};
  });
}

export async function command(scope:Scope,input:unknown,key:string){
  const {company,actor}=scope,b=data(input),op=text(b.action,32,true);
  check(uuid(key),"Missing request ID.");
  const hash=createHash("sha256").update(JSON.stringify(b)).digest("hex");
  try{return await withTransaction(async db=>{
    const a=await access(db,scope,true);
    const role=a.role,settings=a.preferences;
    const one=async(sql:string,...args:unknown[])=>(await db.query(sql,[company,...args])).rows[0];
    const old=await one("SELECT actor,result,fingerprint FROM business_books.actions WHERE company=$1 AND request=$2",key);
    if(old){
      check(old.actor===actor&&old.fingerprint===hash,"Request already used.",409);
      return {id:old.result,replay:true};
    }
    const allow=(test:boolean)=>check(test,"Your role cannot perform this action.",403);
    const edit=()=>allow(editor(role));
    const record=async(id:string)=>{
      await one("INSERT INTO business_books.actions(company,request,actor,operation,fingerprint,result) VALUES($1,$2,$3,$4,$5,$6)",key,actor,op,hash,id);
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,$2,'business_books',$3,$4)",[actor,"book_"+op,id,{businessId:company}]);
      return {id,replay:false};
    };
    const item=async(id:unknown):Promise<Item>=>{
      check(uuid(id));const i=await one("SELECT "+products+" FROM business_books.items WHERE company=$1 AND id=$2",id);
      check(i,"Choose an item in this workspace.");return i;
    };
    const document=async(id:unknown):Promise<Doc>=>{
      check(uuid(id));const d=await one("SELECT "+docs+" FROM business_books.documents WHERE company=$1 AND id=$2",id);
      check(d,"Document unavailable.",404);
      if(d.kind==="payroll")allow(cashier(role)||role==="approver");
      return d;
    };
    if(op==="settings"){
      allow(role==="owner");
      const prefix=text(b.prefix,10,true).toUpperCase();
      check(/^[A-Z0-9-]+$/.test(prefix),"Use letters, digits or hyphens in the prefix.");
      const prefs={prefix,template:choose(b.template,["Classic","Modern","Minimal"]),accent:choose(b.accent,["Indigo","Emerald","Navy"]),
        terms:text(b.terms,600),approval:choose(b.approval,["Independent","Owner operated"]),address:text(b.address,240)};
      await one("UPDATE business_books.config SET preferences=$2 WHERE company=$1",prefs);
      return record(company);
    }
    if(op==="importContacts"){
      edit();
      const rows=parseContacts(b.rows);
      await one(`INSERT INTO business_books.contacts(company,kind,name,details)
        SELECT $1,r.kind,r.name,r.details FROM jsonb_to_recordset($2::jsonb) AS r(kind text,name text,details jsonb)`,JSON.stringify(rows));
      return record(company);
    }
    if(op==="contact"||op==="correct"){
      edit();const details:Record<string,string>={};
      for(const k of ["email","phone","person","category","address","delivery","country","city","state","tags","notes","terms","whatsapp"])details[k]=text(b[k],k==="notes"?500:200);
      check(!details.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email),"Check the email address.");
      if(op==="correct"){
        check(uuid(b.id)&&typeof b.version==="string");
        const changed=await one("UPDATE business_books.contacts SET name=$3,details=$4 WHERE company=$1 AND id=$2 AND NOT archived AND kind=$5 AND xmin::text=$6 RETURNING id",b.id,text(b.name,120,true),details,choose(b.kind,["customer","supplier"]),b.version);
        check(changed,"This contact changed. Reload before editing.",409);
        return record(changed.id);
      }
      return record((await one("INSERT INTO business_books.contacts(company,kind,name,details) VALUES($1,$2,$3,$4) RETURNING id",choose(b.kind,["customer","supplier"]),text(b.name,120,true),details)).id);
    }
    if(op==="archive"||op==="restore"){
      edit();check(uuid(b.id));
      const row=await one("UPDATE business_books.contacts SET archived=$3 WHERE company=$1 AND id=$2 AND archived<>$3 RETURNING id",b.id,op==="archive");
      check(row,"Contact unavailable.");return record(row.id);
    }
    if(op==="item"){
      edit();return record((await one(`INSERT INTO business_books.items(company,kind,name,sku,unit,price,minimum,currency)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,choose(b.kind,["service","order","stock"]),text(b.name,120,true),text(b.sku,48,true).toUpperCase(),text(b.unit,24,true),integer(b.price),integer(b.minimum??0,1000000),choose(b.currency,currencies))).id);
    }
    const create=async(kind:string,body:Body,total:number,due:string,currency:string,contact:string|null,source:string|null,project:string,branch:string)=>{
      const seq=await one("UPDATE business_books.config SET serial_no=serial_no+1 WHERE company=$1 RETURNING serial_no",);
      const prefix:Record<string,string>={invoice:settings.prefix||"INV",quote:"QUO",purchase:"PO",bill:"BILL",expense:"EXP",payroll:"PAY"};
      const number=prefix[kind]+"-"+String(seq.serial_no).padStart(6,"0");
      const state=kind==="quote"?"draft":["purchase","expense","bill","payroll"].includes(kind)?"pending":"issued";
      const row=await one(`INSERT INTO business_books.documents(company,kind,body,total,due,currency,contact,source,project,branch,author,number,state)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,kind,body,total,due,currency,contact,source,project,branch,actor,number,state);
      return record(row.id);
    };
    const identity={company:a.name,brand:a.brand,registration:a.registration,template:settings.template||"Classic",accent:settings.accent||"Indigo",issuer:settings.address||"",terms:text(b.terms??settings.terms,600),reference:text(b.reference),notes:text(b.notes,600)};
    if(["quote","invoice","purchase"].includes(op)){
      edit();
      const currency=choose(b.currency,currencies);
      check(uuid(b.contact));
      const c=await one("SELECT name,details FROM business_books.contacts WHERE company=$1 AND id=$2 AND kind=$3 AND NOT archived",b.contact,op==="purchase"?"supplier":"customer");
      check(c,"Select an active contact.");
      check(Array.isArray(b.lines)&&b.lines.length>0&&b.lines.length<=50);
      const lines:Body["lines"]=[];
      for(const raw of b.lines){
        const l=data(raw),product=await item(l.item);
        check(product.currency===currency&&!lines.some(x=>x.item===product.id),"Use each item once and match the currency.");
        lines.push({item:product.id,name:product.name,unit:product.unit,quantity:integer(l.quantity,1e6,1),price:integer(l.price),discount:integer(l.discount??0)});
      }
      const discount=integer(b.discount??0),taxRate=integer(b.taxRate??0,10000),delivery=integer(b.delivery??0),extra=integer(b.extra??0);
      if(op==="purchase")check(!discount&&!delivery&&!extra&&!b.commission&&!b.depositRate&&!b.depositFixed,"Use line discounts and separate delivery expenses for purchases.");
      const sums=totals(lines,discount,taxRate,delivery,extra,integer(b.depositRate??0,10000),integer(b.depositFixed??0));
      const body={...identity,contact:c.name,address:c.details.address,email:c.details.email,lines,discount,taxRate,delivery,extra,...sums,commission:integer(b.commission??0,10000),agent:text(b.agent)};
      const due=date(b.due);check(due>=today(),"The due date cannot precede issue.");
      let source:string|null=null;
      if(b.revises!==undefined){
        check(op==="quote"&&uuid(b.revises));
        const previous=await one(`UPDATE business_books.documents SET state='superseded',link_digest=NULL
          WHERE company=$1 AND id=$2 AND kind='quote' AND contact=$3 AND state IN ('draft','sent','rejected') RETURNING id`,b.revises,b.contact);
        check(previous,"The original is no longer editable. Check the quotation and customer.",409);
        source=previous.id;
      }
      return create(op,body,sums.total,due,currency,b.contact,source,text(b.project),text(b.branch));
    }
    if(op==="expense"||op==="payroll"){
      let total:number;
      const body:Body={...identity,contact:text(b.name),address:"",email:"",lines:[],subtotal:0,net:0,tax:0,discount:0,delivery:0,extra:0,deposit:0,taxRate:0,commission:0,agent:""};
      if(op==="payroll"){
        allow(cashier(role));check(uuid(b.employee));
        const emp=await one("SELECT full_name FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active' FOR SHARE",b.employee);
        check(emp,"Choose an active employee.");
        const period=text(b.period,7,true);
        check(/^20\d\d-(0[1-9]|1[0-2])$/.test(period),"Choose a payroll month.");
        const base=integer(b.base),allowances=integer(b.allowances??0),bonus=integer(b.bonus??0),incentive=integer(b.incentive??0),deductions=integer(b.deductions??0);
        const calc=salary(base,allowances,bonus,incentive,deductions);
        Object.assign(body,{employee:b.employee,contact:emp.full_name,period,base,allowances,bonus,incentive,deductions,gross:calc.gross});
        total=calc.net;
      }else{
        edit();check(body.contact&&body.reference,"Add a payee and unique expense reference.");
        body.category=choose(b.category,["Operating","Delivery","Direct cost","Reimbursement","Capital","Other"]);
        total=integer(b.amount,9e12,1);
      }
      body.net=body.subtotal=total;
      return create(op,body,total,date(b.due),choose(b.currency,currencies),null,null,text(b.project),text(b.branch));
    }
    if(op==="reverse"){
      allow(cashier(role));check(uuid(b.id));
      const p=await one("SELECT document,amount FROM business_books.payments WHERE company=$1 AND id=$2 AND reversed_at IS NULL",b.id);
      check(p,"Payment missing or already reversed.",409);
      await one("UPDATE business_books.payments SET reversed_by=$3,reversed_at=now(),reason=$4 WHERE company=$1 AND id=$2",b.id,actor,text(b.reason,300,true));
      await one("UPDATE business_books.documents SET paid=paid-$3 WHERE company=$1 AND id=$2",p.document,p.amount);
      return record(b.id);
    }
    const d=await document(b.id);
    const transition=async(state:string)=>{
      await one("UPDATE business_books.documents SET state=$3 WHERE company=$1 AND id=$2",d.id,state);return record(d.id);
    };
    const sale=d.kind==="invoice",purchase=d.kind==="purchase";
    if(d.kind==="payroll"&&(op==="approve"||op==="payment")){
      check(await one("SELECT 1 FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active' FOR SHARE",d.body.employee),"This employee is no longer active.");
    }
    if(op==="approve"||op==="reject"){
      allow(reviewer(role));
      check(d.state==="pending","This decision has already been made.",409);
      check(actor!==d.author||role==="owner"&&settings.approval==="Owner operated","A different reviewer is required.",403);
      await one("UPDATE business_books.documents SET reviewer=$3 WHERE company=$1 AND id=$2",d.id,actor);
      return transition(op==="reject"?"rejected":purchase?"approved":"issued");
    }
    if(op==="payment"){
      allow(cashier(role));
      check(d.state==="issued"&&!d.disputed,"Only issued, undisputed documents can be paid.");
      const amount=integer(b.amount,9e12,1);
      check(amount<=d.total-d.paid,"Amount exceeds the outstanding balance.",409);
      const reference=text(b.reference,100,true).toUpperCase();
      const p=await one(`INSERT INTO business_books.payments(company,document,amount,reference,method,recorded_by,balance_after,issuer_role)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,d.id,amount,reference,choose(b.method,["Bank transfer","Cash","Card","Virtual account","Payment link","Other"]),actor,d.total-d.paid-amount,role);
      await one("UPDATE business_books.documents SET paid=paid+$3 WHERE company=$1 AND id=$2",d.id,amount);
      return record(p.id);
    }
    edit();
    if(["schedule","pause","resume","stop","generate"].includes(op)){
      check(sale&&d.state==="issued"&&!d.disputed&&!d.series&&d.body.lines.every(l=>l.item&&l.quantity>0),"Choose an issued service invoice.");
      check(await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived",d.contact),"The customer is archived.");
      if(op==="schedule"){
        check(!d.repeat_state&&d.body.lines.every(l=>l.item));
        for(const line of d.body.lines)check((await item(line.item)).kind==="service","Monthly billing requires service items.");
        const first=date(b.first);check(first>=today(),"Select today or later.");
        await one("UPDATE business_books.documents SET repeat_state='active',next_issue=$3 WHERE company=$1 AND id=$2",d.id,first);
      }else if(op==="generate"){
        check(d.repeat_state==="active"&&d.next_issue===b.cycle&&d.next_issue&&d.next_issue<=today(),"This cycle is not due.",409);
        const due=date(b.due);check(due>=today(),"Select today or later.");
        const result=await create("invoice",{...d.body,reference:d.number+" / "+d.next_issue},d.total,due,d.currency,d.contact,null,d.project,d.branch);
        await one("UPDATE business_books.documents SET series=$3,cycle=$4 WHERE company=$1 AND id=$2",result.id,d.id,d.next_issue);
        await one("UPDATE business_books.documents SET next_issue=(next_issue + interval '1 month')::date WHERE company=$1 AND id=$2",d.id);
        return result;
      }else{
        check(op==="stop"?["active","paused"].includes(d.repeat_state||""):d.repeat_state===(op==="pause"?"active":"paused"),"Schedule changed.",409);
        await one("UPDATE business_books.documents SET repeat_state=$3 WHERE company=$1 AND id=$2",d.id,op==="stop"?"cancelled":op==="pause"?"paused":"active");
      }
      return record(d.id);
    }
    if(op==="convert"||op==="bill"){
      const quote=op==="convert";
      check(quote?d.kind==="quote"&&d.state==="accepted":purchase&&d.state==="approved","Check the original document status.",409);
      const due=date(b.due);check(due>=today(),"Choose today or later.");
      if(quote)await one("UPDATE business_books.documents SET state='converted' WHERE company=$1 AND id=$2",d.id);
      return create(quote?"invoice":"bill",d.body,d.total,due,d.currency,d.contact,d.id,d.project,d.branch);
    }
    if(d.kind==="quote"){
      if(op==="share"||op==="revoke"){
        check(d.state==="sent"&&(op==="revoke"||d.due>=today()),"Send an unexpired quote first.");
        const token=op==="share"?randomBytes(32).toString("hex"):null;
        const digest=token?createHash("sha256").update(token).digest("hex"):null;
        await one("UPDATE business_books.documents SET link_digest=$3,viewed_at=NULL WHERE company=$1 AND id=$2",d.id,digest);
        return {...await record(d.id),token};
      }
      if(op==="send"&&d.state==="draft"&&d.due>=today())return transition("sent");
      if(op==="accept"&&d.state==="sent"&&d.due>=today())return transition("accepted");
      if(op==="decline"&&d.state==="sent")return transition("rejected");
      if(op==="cancel"&&["draft","sent","accepted"].includes(d.state))return transition("cancelled");
    }
    if(op==="dispute"||op==="resolve"){
      allow(cashier(role));check(sale&&d.state==="issued"&&d.disputed===(op==="resolve"));
      await one("UPDATE business_books.documents SET disputed=$3 WHERE company=$1 AND id=$2",d.id,!d.disputed);return record(d.id);
    }
    if(op==="void"){
      allow(cashier(role));check(!["active","paused"].includes(d.repeat_state||""),"Cancel the schedule first.");check(sale&&d.state==="issued"&&!d.paid&&d.delivery==="open"&&!d.disputed,"Release any reservation and resolve payments first.");
      return transition("void");
    }
    if(["receive","reserve","release","deliver"].includes(op)){
      const receive=op==="receive",reserve=op==="reserve",release=op==="release";
      check(receive?purchase&&d.state==="approved"&&d.delivery==="open":
        sale&&d.state==="issued"&&!d.disputed&&(reserve?d.delivery==="open":release?d.delivery==="reserved":["open","reserved"].includes(d.delivery)),"Delivery state changed.",409);
      for(const l of d.body.lines){
        const i=await item(l.item);
        if(i.kind!=="stock")continue;
        const q=l.quantity;
        let cost=0,qty=0,held=0;
        if(receive){
          qty=q;
          cost=l.price*q-l.discount;
          check(!d.body.discount&&!d.body.extra&&!d.body.delivery,"Use line discounts and separate delivery costs for stock.");
        }else if(reserve){held=q;}
        else if(release){held=-q;}
        else{
          check(d.delivery==="reserved","Reserve the stock before delivery.");
          held=-q;qty=-q;cost=-portion(i.valuation,q,i.quantity);
        }
        check(i.reserved+held<=i.quantity+qty,"Insufficient available stock.",409);
        integer(i.valuation+cost);integer(i.quantity+qty,2e9);
        await one("UPDATE business_books.items SET quantity=quantity+$3,reserved=reserved+$4,valuation=valuation+$5 WHERE company=$1 AND id=$2",i.id,qty,held,cost);
        await one("INSERT INTO business_books.movements(company,document,item,quantity,cost,kind) VALUES($1,$2,$3,$4,$5,$6)",d.id,i.id,qty||held,cost,op);
      }
      await one("UPDATE business_books.documents SET delivery=$3 WHERE company=$1 AND id=$2",d.id,receive?"received":reserve?"reserved":release?"open":"delivered");
      return record(d.id);
    }
    throw new BookError("This action is unavailable for the current document.",409);
  });}catch(e){
    if((e as {code?:string}).code==="23505")throw new BookError("This record or reference already exists.",409);
    throw e;
  }
}
