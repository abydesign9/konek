import {encryptPii,decryptPii} from "@/lib/crypto/pii";
import {deliverTest} from "./testDelivery";
import {changeAccess,planView,currentAccess} from "./sandboxAccess";
import {paymentRights,permits} from "./routing";
import {alerts} from "./intelligence";
import {invoiceLayouts} from "./model";
import {type Data,uuid,text,choose,date,data} from "./inputs";
import {operations,readOperations,unresolved} from "./operations";
import {mainStock,categories} from "./workflows";
import {fulfil} from "./fulfilment";
import {syntheticBooks} from "./synthetic";
import {documentPng} from "./branding";
import {addQuoteFile,quoteDownload} from "./quoteFiles";
import {parseContacts} from "./importContacts";
import {outstanding} from "./balances";
import {maximumMilestones,milestoneInvoices,serviceStages} from "./stages";
import {frequencies,nextCycle,type Frequency} from "./recurrence";
import {contactInput} from "./contacts";
import {createHash,randomBytes} from "node:crypto";
import type {Pool} from "pg";
import {withTransaction} from "@/lib/db";
import {check,integer,totals,currencies,portion,salary,BookError} from "./math";
import {generationReasons,type GenerationReason,reminderDays,editor,reviewer,cashier,today,type Desk,type Doc,type Body,type Item} from "./model";

type DB=Pick<Pool,"query">;
export type Scope={company:string;actor:string};
const docs="closed_at,decision_reason,cost_month::text,parent_expense,next_expense::text,origin_ref,claim_reviewer,payroll_cycle,order_id,supplier_reference,receipt_only,draft_revision,sent_at,cancelled_reason,auto_due_days,replaces,refunded::float8,request_expires_at,reminder_days,reminder_user IS NOT NULL AS subscribed,credited::float8,viewed_at,answered_at,link_digest IS NOT NULL AS shared,CASE WHEN completed_at IS NOT NULL THEN 'completed' ELSE repeat_state END AS repeat_state,repeat_start::text,repeat_end::text,repeat_frequency,repeat_days,next_issue::text,series,cycle::text,id,number,kind,currency,contact,COALESCE(source,balance_quote,milestone_quote) AS source,project,branch,total::float8,paid::float8,state,delivery,disputed,due::text,issued::text,body,author,reviewer";
const products="locations,stock_version,backorders,details,archived,id,name,sku,unit,kind,currency,price::float8,minimum,quantity,reserved,valuation::float8";
export async function access(db:DB,{company,actor}:Scope,write=false){
  check(uuid(company)&&uuid(actor),"Choose a business workspace.",403);
  const {rows:[b]}=await db.query(`SELECT b.management_only,b.legal_name,b.brand_name,b.reg_number,b.owner_user_id FROM business_accounts b
    JOIN users u ON u.id=b.owner_user_id JOIN users a ON a.id=$2 WHERE b.id=$1 AND (b.kyb_status='verified' OR (b.management_only AND b.kyb_status='pending' AND b.owner_user_id=$2 AND u.kyc_status='verified'))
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
  const limits=role==="owner"?null:(await db.query("SELECT permissions FROM business_books.current_assignments WHERE company=$1 AND member=$2",[company,actor])).rows[0]?.permissions as string[]|undefined;
  return {role,paymentRights:limits??null,managementOnly:Boolean(b.management_only),name:String(b.legal_name),brand:String(b.brand_name||b.legal_name),registration:String(b.reg_number||""),preferences:config?.preferences??{},plan:config?.plan??"standard"};
}

export async function read(scope:Scope):Promise<Desk>{
  return withTransaction(async db=>{
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    return snapshot(db,scope);
  });
}
async function snapshot(db:DB,scope:Scope):Promise<Desk>{
    const a=await access(db,scope);
    const rows=async(sql:string)=>(await db.query(sql,[scope.company])).rows;
    const finance=cashier(a.role)||a.role==="approver";
    const filter=finance?"":" AND kind<>'payroll'";
    const documents=await rows("SELECT "+docs+" FROM business_books.documents WHERE company=$1"+filter+" ORDER BY created_at DESC");
    const payments=await rows(`SELECT id,document,receipt_no::text,balance_after::float8,issuer_role,reference,amount::float8,method,created_at,reversed_at,reason FROM business_books.payments
      WHERE company=$1 AND document IN (SELECT id FROM business_books.documents WHERE company=$1${filter}) ORDER BY created_at DESC`);
    const lab=await syntheticBooks(db);
    const activePlan=lab?await currentAccess(db,scope.company):null;
    const independentOnly=!!activePlan?.credential&&activePlan.independent===true;
    return {...a,independentOnly,sandboxPlan:lab&&a.role==="owner"?await planView(db,scope.company,scope.actor):undefined,actor:scope.actor,documents,payments,lab,operations:await readOperations(db,scope,a.role,lab),
      fulfilments:await rows("SELECT request,document,item,kind,quantity,cost::float8,reference,created_at FROM business_books.fulfilments WHERE company=$1 ORDER BY created_at DESC"),
      corrections:await rows("SELECT document,revision,field,value,created_at FROM business_books.invoice_corrections WHERE company=$1 ORDER BY revision"),
      dispatches:lab&&editor(a.role)?await rows("SELECT document,payment,channel,created_at FROM raviion_demo.document_dispatch WHERE company=$1 ORDER BY created_at DESC LIMIT 200"):[],
      logos:Object.fromEntries((await rows(`SELECT digest,png FROM business_books.document_logos l WHERE company=$1 AND
        (digest=(SELECT preferences->>'logo' FROM business_books.config WHERE company=$1) OR
         EXISTS(SELECT 1 FROM business_books.documents d WHERE d.company=l.company AND d.body->>'logo'=l.digest))`)).map(r=>[r.digest,r.png])),
      refunds:await rows("SELECT document,payment,credit,number::text,amount::float8,reference,reason,created_at FROM business_books.refunds WHERE company=$1 ORDER BY created_at DESC"),
      quoteFiles:editor(a.role)?await rows(`SELECT document,id,label,mime,size_bytes,shared FROM business_books.quote_files f WHERE company=$1
        AND NOT EXISTS(SELECT 1 FROM business_books.quote_file_withdrawals w WHERE w.company=f.company AND w.file=f.id) ORDER BY created_at`):[],
      generationFailures:editor(a.role)?await rows("SELECT series,cycle::text,reason,created_at FROM business_books.generation_failures WHERE company=$1 ORDER BY created_at DESC"):[],
      reminders:await rows("SELECT document,day_offset,late_days,outcome,created_at FROM business_books.reminder_events WHERE company=$1 ORDER BY created_at DESC"),
      credits:await rows("SELECT id,number::text,document,amount::float8,reason,reverses,created_at,balance_after::float8 FROM business_books.credit_notes WHERE company=$1 ORDER BY created_at DESC"),
      contacts:await rows("SELECT id,kind,name,details,archived,revision,created_at,merged_into,assigned_employee"+
        (cashier(a.role)?",tax_suffix":"")+" FROM business_books.contacts WHERE company=$1 ORDER BY name"),
      assignees:editor(a.role)?await rows("SELECT id,full_name FROM business_employees WHERE business_account_id=$1 AND status='active' ORDER BY full_name"):[],
      attachments:cashier(a.role)?await rows("SELECT id,contact,created_at,size_bytes,mime FROM business_books.customer_files WHERE company=$1 ORDER BY created_at DESC"):[],
      items:await rows("SELECT "+products+" FROM business_books.items WHERE company=$1 ORDER BY name"),
      movements:await rows("SELECT item,document,kind,quantity,cost::float8,created_at FROM business_books.movements WHERE company=$1 ORDER BY created_at DESC"),
      employees:finance?await rows("SELECT id,full_name,department FROM business_employees WHERE business_account_id=$1 AND status='active' ORDER BY full_name"):[],
      history:await rows("SELECT operation,result,created_at FROM business_books.actions WHERE company=$1 ORDER BY created_at DESC LIMIT 100")};
}

export async function command(scope:Scope,input:unknown,key:string):Promise<{id:string;replay:boolean;token?:string|null}>{
  const {company,actor}=scope,b:Data={...data(input)},op=text(b.action,32,true);
  check(uuid(key),"Missing request ID.");
  const hash=createHash("sha256").update(JSON.stringify(b)).digest("hex");
  try{const outcome=await withTransaction(async db=>{
    const a=await access(db,scope,true);
    const role=a.role,settings=a.preferences;
    if(op==="dispute"||op==="resolve")check(cashier(role),"Access denied.",403);
    if(["sandboxPlan","testSubscription","testDelivery"].includes(op))check(role==="owner"&&!a.managementOnly,"Access denied.",403);
    const permission=op==="cycleStep"&&b.next==="review"?"payCycle":op==="batchCancel"?"batchReview":op;
    if(Object.hasOwn(paymentRights,permission))check(permits(a,permission as keyof typeof paymentRights),"Your payment profile does not allow this action.",403);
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
      check(uuid(id));const d=await one("SELECT "+docs+" FROM business_books.documents WHERE company=$1 AND id=$2 FOR UPDATE",id);
      check(d,"Document unavailable.",404);
      if(d.kind==="payroll")allow(cashier(role)||role==="approver");
      return d;
    };
    if(op==="testSubscription"||op==="testDelivery"){
      await deliverTest(db,company,actor,b);
      return record(company);
    }
    if(op==="sandboxPlan"){
      allow(role==="owner"&&!a.managementOnly);
      await changeAccess(db,company,actor,b.version,b.credential,b.revision,b.cadence,key,b.payment,b.acceptedRecords);
      return record(company);
    }
    if(op==="inbox"&&Array.isArray(b.seen)&&b.seen.length<=1000){
      const current=await snapshot(db,scope);
      const ids=new Set(b.seen);
      const changes=alerts(current).filter(x=>x.read!==ids.has(x.id)).map(x=>({
        event:x.id,label:x.title,category:x.group,destination:x.view,seen:ids.has(x.id)
      }));
      if(changes.length)await one(`INSERT INTO business_books.notice_history(company,actor,event,label,category,destination,read_at)
        SELECT $1,$2,event,label,category,destination,CASE WHEN seen THEN now() END
        FROM jsonb_to_recordset($3::jsonb) AS f(event text,label text,category text,destination text,seen boolean)
        ON CONFLICT(company,actor,event) DO UPDATE SET read_at=excluded.read_at`,actor,JSON.stringify(changes));
    }
    const handled=await operations({db,company,actor,role,key,b,op,one,item,document});
    if(handled)return record(handled);
    if(op==="settings"){
      allow(role==="owner");
      if(b.approval==="Owner operated"&&await syntheticBooks(db)){
        const active=await currentAccess(db,company);
        check(!active.credential||active.independent!==true,"This plan requires independent document review.",403);
      }
      const prefix=text(b.prefix,10,true).toUpperCase();
      check(/^[A-Z0-9-]+$/.test(prefix),"Use letters, digits or hyphens in the prefix.");
      let logo=settings.logo||"";
      if(b.logoPixels==="")logo="";
      else if(b.logoPixels!==undefined){
        const png=documentPng(b.logoPixels);
        logo=createHash("sha256").update(png).digest("hex");
        await one("INSERT INTO business_books.document_logos(company,digest,png) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",logo,png);
      }
      const ink=text(b.ink??settings.ink,7),signer=text(b.signer??settings.signer,80);
      check(!ink||/^#[0-9a-fA-F]{6}$/.test(ink),"Choose a valid brand colour.");
      if(ink){
        const channels=[1,3,5].map(i=>Number.parseInt(ink.slice(i,i+2),16)/255).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4);
        check(channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722<=0.183,"Choose a darker colour for legible white text.");
      }
      const prefs={prefix,logo,ink,signer,
        typeface:choose(b.typeface??settings.typeface??"Sans",["Sans","Serif","Mono"]),
        spacing:choose(b.spacing??settings.spacing??"Comfortable",["Comfortable","Compact"]),
        template:choose(b.template,["Classic","Modern","Minimal"]),accent:choose(b.accent,["Indigo","Emerald","Navy"]),
        terms:text(b.terms,600),footer:text(b.footer??settings.footer,180),approval:choose(b.approval,["Independent","Owner operated"]),address:text(b.address,240)};
      await one("UPDATE business_books.config SET preferences=$2 WHERE company=$1",prefs);
      return record(company);
    }
    if(op==="mergeCustomer"){
      allow(cashier(role));
      check(uuid(b.id)&&uuid(b.target)&&b.id!==b.target,"Choose two different customers.");
      const source=await one(`SELECT id FROM business_books.contacts WHERE company=$1 AND id=$2
        AND kind='customer' AND NOT archived AND revision=$3 AND NOT EXISTS
        (SELECT 1 FROM business_books.contacts WHERE company=$1 AND merged_into=$2) FOR UPDATE`,b.id,integer(b.revision,2147483647,1));
      const target=await one(`SELECT id FROM business_books.contacts WHERE company=$1 AND id=$2
        AND kind='customer' AND NOT archived AND revision=$3 FOR UPDATE`,b.target,integer(b.targetRevision,2147483647,1));
      check(source&&target,"Choose current, active customers. A customer with linked duplicates must remain the primary record.",409);
      check(!await one(`SELECT 1 FROM business_books.documents WHERE company=$1 AND contact=$2 AND
         ((kind='order' AND state NOT IN ('returned','completed','cancelled')) OR (kind='invoice' AND state='draft'))`,b.id),
         "Finish the open sales orders and invoice drafts on this profile first.",409);
      check(!await one("SELECT 1 FROM business_books.documents WHERE company=$1 AND contact=$2 AND repeat_state IN ('active','paused') AND completed_at IS NULL",b.id),"Cancel existing schedules on the duplicate first.");
      await one("UPDATE business_books.contacts SET archived=true,merged_into=$3,revision=revision+1,updated_at=now(),updated_by=$4 WHERE company=$1 AND id=$2",b.id,b.target,actor);
      await one("UPDATE business_books.contacts SET revision=revision+1,updated_at=now(),updated_by=$3 WHERE company=$1 AND id=$2",b.target,actor);
      await one("UPDATE business_books.documents SET link_digest=NULL,guest_digest=NULL,guest_slot=NULL,receipt_only=false,request_expires_at=NULL,reminder_user=NULL,reminder_consent_at=NULL,reminder_days='{}' WHERE company=$1 AND contact=$2",b.id);
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_duplicate_linked','business_books',$2,$3)",[actor,b.id,{businessId:company,target:b.target}]);
      return record(b.target);
    }
    if(op==="contact"||op==="editContact"||op==="importContacts"||op==="importCustomers"){
      edit();
      const insert=async(input:Data,kind:string)=>{
        const {name,details}=contactInput(input);
        return (await one("INSERT INTO business_books.contacts(company,kind,name,details,updated_by) VALUES($1,$2,$3,$4,$5) RETURNING id",kind,name,details,actor)).id;
      };
      if(op==="importContacts"){
        const entries=parseContacts(b.rows);
        let first="";
        for(const row of entries){
          const id=await insert({name:row.name,...row.details},row.kind);
          if(!first)first=id;
          await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_contact_imported','business_books',$2,$3)",[actor,id,{businessId:company,kind:row.kind}]);
        }
        return record(first);
      }
      if(op==="importCustomers"){
        check(Array.isArray(b.rows)&&b.rows.length>0&&b.rows.length<=250,"Import 1 to 250 customers.");
        let first="";
        for(const row of b.rows){
          const id=await insert(data(row),"customer");
          if(!first)first=id;
          await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_customer_imported','business_books',$2,$3)",[actor,id,{businessId:company}]);
        }
        return record(first);
      }
      const kind=choose(b.kind,["customer","supplier"]);
      const assigned=b.assignedEmployee||null;
      if(assigned)check(kind==="customer"&&uuid(assigned)&&await one("SELECT id FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active' FOR SHARE",assigned),"Choose an active employee in this business.");
      if(op==="contact"){
        const id=await insert(b,kind);
        if(assigned)await one("UPDATE business_books.contacts SET assigned_employee=$3 WHERE company=$1 AND id=$2",id,assigned);
        return record(id);
      }
      check(uuid(b.id));
      const {name,details}=contactInput(b);
      const updated=await one(`UPDATE business_books.contacts SET name=$3,details=details||$4::jsonb,
          updated_at=now(),updated_by=$5,revision=revision+1
        WHERE company=$1 AND id=$2 AND kind=$6 AND NOT archived AND revision=$7 RETURNING id`,
        b.id,name,details,actor,kind,integer(b.revision,2147483647,1));
      check(updated,"Contact unavailable or changed. Reload the latest record before editing.",409);
      if(b.assignedEmployee!==undefined)await one("UPDATE business_books.contacts SET assigned_employee=$3 WHERE company=$1 AND id=$2",b.id,assigned);
      await one("UPDATE business_books.documents SET link_digest=NULL,request_expires_at=NULL,reminder_user=NULL WHERE company=$1 AND contact=$2 AND link_digest IS NOT NULL AND lower(coalesce(body->>'email',''))<>lower($3)",b.id,details.email);
      return record(updated.id);
    }
    if(op==="archive"||op==="restore"){
      edit();check(uuid(b.id));
      if(op==="archive")check(!await one(`SELECT 1 FROM business_books.documents d
        WHERE company=$1 AND contact=$2 AND kind='invoice' AND state='issued' AND
          (disputed OR total>paid+coalesce(credited,0) OR EXISTS(SELECT 1 FROM business_books.follow_ups f
            WHERE f.company=$1 AND f.document=d.id AND f.completed_at IS NULL))`,b.id),
        "Settle open invoices, resolve disputes and complete follow-ups before archiving this customer.",409);
      const row=await one("UPDATE business_books.contacts SET archived=$3,updated_at=now(),updated_by=$4,revision=revision+1 WHERE company=$1 AND id=$2 AND merged_into IS NULL AND archived<>$3 RETURNING id",b.id,op==="archive",actor);
      check(row,"Contact unavailable.");
      if(op==="archive")await one("UPDATE business_books.documents SET link_digest=NULL,guest_digest=NULL,guest_slot=NULL,receipt_only=false,request_expires_at=NULL,reminder_user=NULL,reminder_consent_at=NULL,reminder_days='{}' WHERE company=$1 AND contact=$2",b.id);
      return record(row.id);
    }
    if(op==="item"){
      edit();
      const supplier=text(b.supplier);
      if(supplier)check(uuid(supplier)&&await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND kind='supplier' AND NOT archived",supplier),"Select an active supplier.");
      const alternatives=b.alternatives??[];
      check(Array.isArray(alternatives)&&alternatives.length<=10&&new Set(alternatives).size===alternatives.length);
      for(const id of alternatives)check(uuid(id)&&id!==supplier&&await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND kind='supplier' AND NOT archived",id),"Select different active suppliers.");
      const details={alternatives,category:text(b.category),description:text(b.description,300),barcode:text(b.barcode,64),
        cost:integer(b.cost??0),taxCategory:text(b.taxCategory),supplier};
      return record((await one(`INSERT INTO business_books.items(company,kind,name,sku,unit,price,minimum,currency,details)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,choose(b.kind,["service","order","stock"]),text(b.name,120,true),text(b.sku,48,true).toUpperCase(),text(b.unit,24,true),integer(b.price),integer(b.minimum??0,1000000),choose(b.currency,currencies),details)).id);
    }
    if(op==="archiveItem"||op==="restoreItem"){
      allow(cashier(role));const product=await item(b.id);
      check(!product.quantity&&!product.reserved&&!!product.archived===(op==="restoreItem"),"Stock or status changed.",409);
      if(op==="archiveItem")check(!await one(`SELECT 1 FROM business_books.documents WHERE company=$1
        AND (state IN ('draft','pending','sent','accepted','confirmed','procurement','processing','ready') OR
          (kind='purchase' AND state='approved' AND delivery<>'received') OR
          (kind='invoice' AND state='issued' AND (delivery<>'delivered' OR repeat_state IN ('active','paused'))))
        AND body->'lines' @> jsonb_build_array(jsonb_build_object('item',$2::text))`,product.id),"Finish active documents before archiving.");
      await one("UPDATE business_books.items SET archived=$3 WHERE company=$1 AND id=$2",product.id,op==="archiveItem");
      return record(product.id);
    }
    const create=async(kind:string,body:Body,total:number,due:string,currency:string,contact:string|null,source:string|null,project:string,branch:string,recordAction=true)=>{
      if(project){
        const job=await one("SELECT name,customer,currency,closed_at FROM business_books.projects WHERE company=$1 AND lower(name)=lower($2)",project);
        if(job)check(!job.closed_at&&job.name===project&&job.currency===currency&&(!["quote","order","invoice"].includes(kind)||job.customer===contact),
          "Use the open project’s exact name, customer and currency.");
      }
      const seq=await one("UPDATE business_books.config SET serial_no=serial_no+1 WHERE company=$1 RETURNING serial_no",);
      const prefix:Record<string,string>={order:"SO",invoice:settings.prefix||"INV",quote:"QUO",purchase:"PO",bill:"BILL",expense:"EXP",payroll:"PAY"};
      const number=prefix[kind]+"-"+String(seq.serial_no).padStart(6,"0");
      const state=kind==="order"&&op==="createOrder"?"confirmed":kind==="order"||kind==="quote"||kind==="purchase"&&b.saveOnly===true||["saveDraft","saveExpenseDraft"].includes(op)?"draft":["purchase","expense","bill","payroll"].includes(kind)?"pending":"issued";
      const m=body.milestone;
      const final=body.stage==="balance"||!!m&&m.position===m.count;
      const middle=m&&m.position>1&&!final?m.position:null;
      const row=await one(`INSERT INTO business_books.documents(company,kind,body,total,due,currency,contact,source,project,branch,author,number,state,balance_quote,milestone_quote,milestone_position,issued)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::date) RETURNING id`,kind,body,total,due,currency,contact,
        final||middle?null:source,project,branch,actor,number,state,final?source:null,middle?source:null,middle,today());
      if(!recordAction)return {id:row.id,replay:false};
      return record(row.id);
    };
    const identity={managementOnly:a.managementOnly,company:a.name,brand:a.brand,registration:a.registration,template:settings.template||"Classic",accent:settings.accent||"Indigo",issuer:settings.address||"",terms:text(b.terms??settings.terms,600),reference:text(b.reference),notes:text(b.notes,600)};
    if(["quote","invoice","order","purchase","reviseQuote","replaceInvoice","saveDraft"].includes(op)){
      edit();
      const currency=choose(b.currency,currencies);
      const typed=["invoice","saveDraft","replaceInvoice"].includes(op);
      if(typed&&op!=="replaceInvoice"&&!b.contact){
        const {name,details}=contactInput({name:b.customerName,phone:b.customerPhone,email:b.customerEmail,preferredCurrency:currency});
        const existing=await one("SELECT id,details FROM business_books.contacts WHERE company=$1 AND kind='customer' AND lower(name)=lower($2) AND NOT archived",name);
        if(existing){
          const sameEmail=details.email.toLowerCase()===String(existing.details.email||"").toLowerCase();
          const samePhone=details.phone===String(existing.details.phone||"");
          check((details.phone||details.email)&&samePhone&&sameEmail,"This customer name is already saved. Select the saved customer or use a distinct name.",409);
          b.contact=existing.id;
        }else b.contact=(await one("INSERT INTO business_books.contacts(company,kind,name,details,updated_by) VALUES($1,'customer',$2,$3,$4) RETURNING id",name,details,actor)).id;
      }
      check(uuid(b.contact));
      const c=await one("SELECT name,details FROM business_books.contacts WHERE company=$1 AND id=$2 AND kind=$3 AND NOT archived",b.contact,op==="purchase"?"supplier":"customer");
      check(c,"Select an active contact.");
      check(Array.isArray(b.lines)&&b.lines.length>0&&b.lines.length<=50);
      const lines:Body["lines"]=[];
      for(const raw of b.lines){
        const l=data(raw);
        const product=await item(typed&&!l.item?(await one(
          "INSERT INTO business_books.items(company,kind,name,sku,unit,price,minimum,currency,details) VALUES($1,'service',$2,$3,'service',$4,0,$5,'{}') RETURNING id",
          text(l.name,120,true),"SVC-"+randomBytes(12).toString("hex").toUpperCase(),integer(l.price),currency
        )).id:l.item);
        check(!product.archived&&product.currency===currency&&!lines.some(x=>x.item===product.id),"Use each item once and match the currency.");
        lines.push({item:product.id,name:product.name,description:text(l.description,300),unit:product.unit,quantity:integer(l.quantity,1e6,1),price:integer(l.price),discount:integer(l.discount??0)});
      }
      const discount=integer(b.discount??0),taxRate=integer(b.taxRate??0,10000),delivery=integer(b.delivery??0),extra=integer(b.extra??0);
      if(op==="purchase")check(!discount&&!extra&&!b.commission&&!b.depositRate&&!b.depositFixed,"Use line discounts and separate delivery expenses for purchases.");
      const sums=totals(lines,discount,taxRate,delivery,extra,integer(b.depositRate??0,10000),integer(b.depositFixed??0));
      let salesperson:undefined|{salespersonId:string;agent:string};
      if(b.salespersonId){
        check(op!=="purchase"&&uuid(b.salespersonId),"Choose a salesperson for this sale.");
        const staff=await one("SELECT full_name FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active' FOR SHARE",b.salespersonId);
        check(staff,"Choose an active salesperson in this business.");
        salesperson={salespersonId:b.salespersonId,agent:staff.full_name};
      }
      const custom=typed&&b.ink!==undefined;
      const colour=custom?choose(b.ink,["#5144dc","#155e52","#9f1239","#1e3a8a","#23233e",settings.ink||"#5144dc"]):settings.ink;
      const buyer=op==="purchase"?{location:text(b.location,200),paymentTerms:text(b.paymentTerms,300),matched:b.matched===true||!!b.orderId}:{logo:settings.logo,ink:colour,typeface:custom?choose(b.typeface,["Sans","Serif","Mono"]):settings.typeface,spacing:custom?choose(b.spacing,["Comfortable","Compact"]):settings.spacing,signer:settings.signer,customerOrder:text(b.customerOrder,80),deliveryTerms:text(b.deliveryTerms,300),
        paymentTerms:text(b.paymentTerms,300),footer:text(settings.footer,180)};
      const body={...identity,...buyer,...(b.layout&&["invoice","saveDraft","replaceInvoice"].includes(op)?{layout:choose(b.layout,invoiceLayouts)}:{}),contact:c.name,address:c.details.address,email:c.details.email,lines,discount,taxRate,delivery,extra,...sums,commission:integer(b.commission??0,10000),agent:text(b.agent),...salesperson};
      const due=date(b.due);check(due>=today(),"The due date cannot precede issue.");
      if(op==="saveDraft"){
        if(!b.id)return create("invoice",body,sums.total,due,currency,b.contact,null,text(b.project),text(b.branch));
        const prior=await document(b.id);
        check(prior.kind==="invoice"&&prior.state==="draft"&&prior.draft_revision===b.revision,"Draft changed. Reload before editing.",409);
        await one(`UPDATE business_books.documents SET body=$3,total=$4,due=$5,currency=$6,contact=$7,
          project=$8,branch=$9,draft_revision=draft_revision+1 WHERE company=$1 AND id=$2`,
          prior.id,body,sums.total,due,currency,b.contact,text(b.project),text(b.branch));
        return record(prior.id);
      }
      if(op==="replaceInvoice"){
        allow(cashier(role));
        const old=await document(b.id);
        const reason=text(b.reason,300,true);
        check(old.kind==="invoice"&&old.state==="issued"&&!old.disputed&&old.delivery==="open"&&!old.paid&&!old.credited&&
          !old.repeat_state&&!old.series&&!old.body.stage&&!old.source&&old.currency===currency&&old.contact===b.contact,
          "Only an unpaid standalone invoice without delivery or a schedule can be replaced.",409);
        check(!await one(`SELECT 1 FROM business_books.payments WHERE company=$1 AND document=$2
          UNION ALL SELECT 1 FROM business_books.credit_notes WHERE company=$1 AND document=$2`,old.id),
          "Invoices with payment or credit history need separate review.",409);
        const replacement=await create("invoice",{...body,replacementOf:old.number},sums.total,due,currency,b.contact,null,text(b.project),text(b.branch),false);
        await one("UPDATE business_books.documents SET replaces=$3 WHERE company=$1 AND id=$2",replacement.id,old.id);
        await one(`UPDATE business_books.documents SET state='replaced',link_digest=NULL,request_expires_at=NULL,
          reminder_days='{}',reminder_user=NULL,reminder_consent_at=NULL WHERE company=$1 AND id=$2`,old.id);
        await db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_replacement','business_books',$2,$3)`,
          [actor,old.id,{businessId:company,replacement:replacement.id,reason}]);
        return record(replacement.id);
      }
      if(op==="reviseQuote"){
        const old=await document(b.id);
        check(old.kind==="quote"&&["draft","sent","rejected"].includes(old.state)&&old.contact===b.contact&&
          old.currency===currency&&old.state===b.expectedState,"The quotation has changed or cannot be revised. Refresh before trying again.",409);
        check(!await one("SELECT 1 FROM business_books.documents WHERE company=$1 AND source=$2 AND kind='quote'",old.id),
          "A later revision already exists.",409);
        // Public decisions and revisions take the same row lock. Never replace an accepted offer.
        await one(`UPDATE business_books.documents SET link_digest=NULL,
          state=CASE WHEN state='rejected' THEN state ELSE 'superseded' END WHERE company=$1 AND id=$2`,old.id);
        return create("quote",body,sums.total,due,currency,b.contact,old.id,text(b.project),text(b.branch));
      }
      if(op==="purchase"&&b.orderId){
        const order=await document(b.orderId);
        check(order.kind==="order"&&["confirmed","procurement","processing"].includes(order.state)&&order.currency===currency,
          "Choose a current order in the same currency.");
        check(lines.every(l=>order.body.lines.some(o=>o.item===l.item)),"Purchase lines must belong to this order.");
        const committed=await db.query<{item:string;quantity:number}>(`SELECT l->>'item' AS item,sum((l->>'quantity')::bigint)::float8 AS quantity
          FROM business_books.documents p CROSS JOIN LATERAL jsonb_array_elements(p.body->'lines') l
          WHERE p.company=$1 AND p.order_id=$2 AND p.kind='purchase' AND p.state NOT IN ('rejected','cancelled') GROUP BY 1`,[company,order.id]);
        for(const line of order.body.lines){
          const prior=committed.rows.find(r=>r.item===line.item)?.quantity??0;
          check(prior+lines.filter(l=>l.item===line.item).reduce((n,l)=>n+l.quantity,0)<=line.quantity,
            "Existing and proposed purchases exceed the sales order quantity.",409);
        }
        const created=await create(op,body,sums.total,due,currency,b.contact,null,order.project,order.branch);
        await one("UPDATE business_books.documents SET order_id=$3 WHERE company=$1 AND id=$2",created.id,order.id);
        if(order.state==="confirmed")await one("UPDATE business_books.documents SET state='procurement' WHERE company=$1 AND id=$2",order.id);
        return created;
      }
      return create(op,body,sums.total,due,currency,b.contact,null,text(b.project),text(b.branch));
    }
    if(op==="discardExpenseDraft"){
      edit();
      const draft=await document(b.id);
      allow(draft.author===actor);
      check(draft.kind==="expense"&&draft.state==="draft"&&draft.draft_revision===b.revision,"Expense draft changed. Reopen it before editing.",409);
      await one("UPDATE business_books.documents SET state='rejected',decision_reason='Draft discarded' WHERE company=$1 AND id=$2",draft.id);
      return record(draft.id);
    }
    if(["expense","payroll","saveExpenseDraft"].includes(op)){
      const saveExpense=op==="saveExpenseDraft";
      const expense=op!=="payroll";
      let draft:Doc|undefined;
      let total:number;
      const body:Body={...identity,contact:text(b.name),address:"",email:"",lines:[],subtotal:0,net:0,tax:0,discount:0,delivery:0,extra:0,deposit:0,taxRate:0,commission:0,agent:""};
      if(op==="payroll"){
        allow(cashier(role));check(uuid(b.employee));
        const emp=await one("SELECT full_name FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active' AND NOT EXISTS (SELECT 1 FROM business_books.employment WHERE company=$1 AND employee=$2 AND state<>'active') FOR SHARE",b.employee);
        check(emp,"Choose an active employee.");
        const period=text(b.period,7,true);
        check(/^20\d\d-(0[1-9]|1[0-2])$/.test(period),"Choose a payroll month.");
        check(!await one(`SELECT 1 FROM business_books.documents d JOIN business_books.pay_cycles c ON c.company=d.company AND c.id=d.payroll_cycle
          WHERE d.company=$1 AND d.body->>'employee'=$2 AND c.state<>'cancelled' AND $3 BETWEEN to_char(c.starts,'YYYY-MM') AND to_char(c.ends,'YYYY-MM')`,b.employee,period),
          "A payroll cycle already covers this employee and month.",409);
        const base=integer(b.base),allowances=integer(b.allowances??0),bonus=integer(b.bonus??0),incentive=integer(b.incentive??0),deductions=integer(b.deductions??0);
        const calc=salary(base,allowances,bonus,incentive,deductions);
        Object.assign(body,{employee:b.employee,contact:emp.full_name,period,base,allowances,bonus,incentive,deductions,gross:calc.gross});
        total=calc.net;
      }else{
        edit();check(body.contact&&body.reference,"Add a payee and unique expense reference.");
        if(b.id){
          draft=await document(b.id);
          check(draft.kind==="expense"&&draft.state==="draft"&&draft.draft_revision===b.revision,"Expense draft changed. Reopen it before editing.",409);
          allow(draft.author===actor);
        }
        if(saveExpense||draft)check(!b.cardTransaction,"Import settled card transactions from Expenses.");
        if(saveExpense)check(Array.isArray(b.allocations),"Select split allocation before saving this draft.");
        const category=text(b.category,60,true);
        check(categories.includes(category)||await one("SELECT 1 FROM business_books.budgets WHERE company=$1 AND category=$2",category),"Choose an existing category or set its budget.");
        body.category=category;
        total=integer(b.amount,9e12,1);
        if(b.allocations!==undefined){
          check(Array.isArray(b.allocations)&&(saveExpense||b.allocations.length>=2)&&b.allocations.length<=30,"Select at least two departments or cost centres.");
          const names=new Set<string>();
          body.allocations=b.allocations.map(entry=>{
            const row=data(entry),name=text(row.name,80,true);
            check(!names.has(name.toLowerCase()),"Choose each allocation once.");names.add(name.toLowerCase());
            return {name,amount:integer(row.amount,total,1)};
          });
          const allocated=body.allocations.reduce((n,x)=>n+x.amount,0);
          check(!b.department&&(saveExpense?allocated<=total:allocated===total),
            saveExpense?"Allocations cannot exceed the expense.":"Allocate the full expense before submitting.");
          for(const row of body.allocations)check(await one("SELECT 1 FROM business_books.units WHERE company=$1 AND name=$2 AND NOT archived AND kind IN ('Department','Cost centre')",row.name),"Choose active departments or cost centres.");
        }
        body.expenseDate=date(b.expenseDate||today());check(body.expenseDate<=today(),"Use the actual expense date.");
        body.method=choose(b.method||"Other",["Bank transfer","Cash","Card","Wallet","Other"]);
        body.taxTreatment=text(b.taxTreatment,100);body.department=text(b.department,80);
        if(b.vendor){
          check(uuid(b.vendor)&&await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived AND kind='supplier'",b.vendor),"Check the supplier.");
          body.vendor=b.vendor;
        }
        body.claim=category==="Reimbursement";
        if(b.employee||body.claim){
          check(uuid(b.employee)&&await one("SELECT 1 FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active' FOR SHARE",b.employee),"Choose an active employee.");
          body.employee=b.employee;
        }
        if(b.cardTransaction){
          allow(cashier(role));
          check(uuid(b.cardTransaction)&&!body.claim);
          const source=await one(`SELECT t.amount_minor::float8 AS amount,t.currency,t.provider_ref,(t.created_at AT TIME ZONE 'UTC')::date::text AS day
            FROM business_card_transactions t JOIN business_cards c ON c.id=t.business_card_id
            WHERE c.business_account_id=$1 AND t.id=$2 AND t.status='settled' FOR SHARE OF t`,b.cardTransaction);
          check(source&&total===source.amount&&source.currency===b.currency&&source.provider_ref===b.originRef,"Review the settled card transaction.");
          body.cardTransaction=b.cardTransaction;body.expenseDate=source.day;body.method="Card";
        }
        const origin=text(b.originRef,120).toUpperCase();
        check(!await one(`SELECT 1 FROM business_books.documents WHERE company=$1 AND kind='expense' AND state<>'rejected'
          AND id IS DISTINCT FROM $4::uuid
          AND (upper(body->>'reference') IN ($2,nullif($3,'')) OR upper(origin_ref) IN ($2,nullif($3,'')))`,body.reference.toUpperCase(),origin,draft?.id??null),
          "This expense or transaction reference has already been recorded.",409);
        check(!b.monthly||!body.claim&&!b.orderId&&!b.cardTransaction,"Only ordinary expenses can recur.");
      }
      body.net=body.subtotal=total;
      const expenseFields=async(id:string)=>{
        const next=b.monthly===true?nextCycle(body.expenseDate!,body.expenseDate!,"monthly",null,null):null;
        await one("UPDATE business_books.documents SET cost_month=$3,origin_ref=nullif($4,''),next_expense=$5 WHERE company=$1 AND id=$2",
          id,body.expenseDate,text(b.originRef,120).toUpperCase(),next);
      };
      let order:Doc|undefined;
      if(expense&&b.orderId){
        order=await document(b.orderId);
        check(order.kind==="order"&&["confirmed","procurement","processing","ready","completed"].includes(order.state)
          &&order.currency===b.currency&&["Delivery","Direct cost"].includes(body.category??""),
          "Link delivery or direct costs to a confirmed order in the same currency.");
        body.salesOrder=order.number;
      }
      if(saveExpense){
        body.expenseDraft={monthly:b.monthly===true,orderId:order?.id};
      }
      const currency=choose(b.currency,currencies),due=date(b.due);
      const project=order?.project??text(b.project),branch=order?.branch??text(b.branch);
      if(draft&&project){
        const job=await one("SELECT name,currency,closed_at FROM business_books.projects WHERE company=$1 AND lower(name)=lower($2)",project);
        if(job)check(!job.closed_at&&job.name===project&&job.currency===currency,"Use the open project’s exact name and currency.");
      }
      if(draft){
        await one(`UPDATE business_books.documents SET body=$3,total=$4,due=$5,currency=$6,project=$7,branch=$8,
          state=$9,draft_revision=draft_revision+1,issued=CASE WHEN $9='pending' THEN $10::date ELSE issued END
          WHERE company=$1 AND id=$2`,draft.id,body,total,due,currency,project,branch,saveExpense?"draft":"pending",today());
      }
      const result=draft?await record(draft.id):await create(expense?"expense":"payroll",body,total,due,currency,null,null,project,branch);
      if(expense){
        if(order&&!saveExpense)await one("UPDATE business_books.documents SET order_id=$3 WHERE company=$1 AND id=$2",result.id,order.id);
        if(saveExpense)await one("UPDATE business_books.documents SET origin_ref=nullif($3,'') WHERE company=$1 AND id=$2",result.id,text(b.originRef,120).toUpperCase());
        else await expenseFields(result.id);
      }
      return result;
    }
    if(op==="reverse"){
      allow(cashier(role));check(uuid(b.id));
      const p=await one("SELECT document,amount FROM business_books.payments WHERE company=$1 AND id=$2 AND reversed_at IS NULL",b.id);
      check(p,"Payment missing or already reversed.",409);
      check(!await one("SELECT 1 FROM business_books.documents WHERE company=$1 AND id=$2 AND body ? 'cardTransaction'",p.document),
        "Reconcile the settled charge on the original card.",409);
      check(!await one("SELECT 1 FROM business_books.refunds WHERE company=$1 AND payment=$2",b.id),
        "A refunded receipt cannot also be reversed.",409);
      check(!await one(`SELECT 1 FROM business_books.documents s JOIN business_books.payment_plans p ON p.company=s.company AND p.document=s.id
        WHERE s.company=$1 AND (s.body->>'claimId'=$2 OR (s.body->'claimAmounts') ? $2) AND s.state<>'rejected' AND p.state IN ('review','approved','pending','failed')`,p.document),
        "Resolve the open payroll test for this claim first.",409);
      check(!await one(`SELECT 1 FROM business_books.documents d JOIN business_books.projects j
        ON j.company=d.company AND j.name=d.project WHERE d.company=$1 AND d.id=$2 AND j.closed_at IS NOT NULL`,p.document),
        "Reopen this project before reversing its payment.",409);
      await one(`UPDATE business_books.documents po SET closed_at=NULL FROM business_books.documents bill
        WHERE po.company=$1 AND bill.company=po.company AND po.id=bill.source AND bill.kind='bill' AND bill.id=$2 AND po.closed_at IS NOT NULL`,p.document);
      await one("UPDATE business_books.payments SET reversed_by=$3,reversed_at=now(),reason=$4 WHERE company=$1 AND id=$2",b.id,actor,text(b.reason,300,true));
      await one(`UPDATE business_books.documents SET paid=paid-$3,
        link_digest=CASE WHEN receipt_only THEN NULL ELSE link_digest END,
        request_expires_at=CASE WHEN receipt_only THEN NULL ELSE request_expires_at END,receipt_only=false
        WHERE company=$1 AND id=$2`,p.document,p.amount);
      return record(b.id);
    }
    const d=await document(b.id);
    check(!d.payroll_cycle,"Use the payroll cycle for this test row.",409);
    if(["addQuoteFile","readQuoteFile","withdrawQuoteFile"].includes(op)){
      edit();check(d.kind==="quote"||d.kind==="invoice","Choose a quotation or invoice.");
      if(op==="readQuoteFile"){
        check(uuid(b.file));
        const download=await quoteDownload(db,company,d.id,b.file);
        await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_readQuoteFile','business_books',$2,$3)",
          [actor,d.id,{businessId:company,file:b.file}]);
        return {id:d.id,replay:false,...download};
      }
      check(d.state==="draft","Files are fixed after sending. Create a new revision.",409);
      let file=b.file;
      if(op==="addQuoteFile")file=await addQuoteFile(db,company,d.id,actor,key,b);
      else{
        check(uuid(file));
        const saved=await one(`INSERT INTO business_books.quote_file_withdrawals(company,file,actor)
          SELECT company,id,$4 FROM business_books.quote_files WHERE company=$1 AND document=$2 AND id=$3
          ON CONFLICT DO NOTHING RETURNING file`,d.id,file,actor);
        check(saved,"File unavailable or already withdrawn.",409);
      }
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,$2,'business_books',$3,$4)",
        [actor,"book_quote_file_"+(op==="addQuoteFile"?"added":"withdrawn"),d.id,{businessId:company,file}]);
      return record(d.id);
    }
    const transition=async(state:string)=>{
      await one("UPDATE business_books.documents SET state=$3 WHERE company=$1 AND id=$2",d.id,state);return record(d.id);
    };
    const sale=d.kind==="invoice",purchase=d.kind==="purchase";
    if(d.kind==="payroll"&&(op==="approve"||op==="payment")){
      check(await one("SELECT 1 FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active' AND NOT EXISTS (SELECT 1 FROM business_books.employment WHERE company=$1 AND employee=$2 AND state<>'active') FOR SHARE",d.body.employee),"This employee is no longer active.");
    }
    if(op==="createOrder"){
      edit();
      check(d.kind==="quote"&&d.state==="accepted","Select an accepted quotation.",409);
      check(await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived",d.contact),"Customer archived.");
      const due=date(b.due);check(due>=today(),"Choose a current delivery date.");
      await one("UPDATE business_books.documents SET state='converted',link_digest=NULL WHERE company=$1 AND id=$2",d.id);
      return create("order",{...d.body,quotation:d.number},d.total,due,d.currency,d.contact,d.id,d.project,d.branch);
    }
    if(op==="orderStage"||op==="billOrder"){
      edit();check(d.kind==="order"&&d.state===b.expectedState,"Review the latest order.",409);
      const invoice=await one("SELECT "+docs+" FROM business_books.documents WHERE company=$1 AND source=$2 AND kind='invoice' FOR UPDATE",d.id);
      const buyer=await one("SELECT name,details FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived",d.contact);
      if(op==="billOrder"){
        check(!invoice&&["confirmed","procurement","processing","ready"].includes(d.state),"Order already invoiced or unavailable.",409);
        check(buyer&&buyer.name===d.body.contact&&(buyer.details.email||"")===(d.body.email||"")&&
          (buyer.details.address||"")===(d.body.address||"")&&a.name===d.body.company&&!!a.managementOnly===!!d.body.managementOnly,
          "The customer or issuer changed. Review this order.",409);
        const due=date(b.due);check(due>=today(),"Choose a current payment date.");
        return create("invoice",{...d.body,salesOrder:d.number},d.total,due,d.currency,d.contact,d.id,d.project,d.branch);
      }
      const next=choose(b.next,["confirmed","procurement","processing","ready","completed","cancelled"]);
      const allowed:Record<string,string[]>={draft:["confirmed","cancelled"],confirmed:["procurement","processing","cancelled"],
        procurement:["processing","cancelled"],processing:["ready","cancelled"],ready:["completed","cancelled"]};
      check(allowed[d.state]?.includes(next),"This step is unavailable.",409);
      if(next==="cancelled"){
        check(!invoice&&!await one("SELECT 1 FROM business_books.documents WHERE company=$1 AND order_id=$2 AND state NOT IN ('rejected','cancelled')",d.id),
          "Resolve linked invoices and purchases first.",409);
        await one("UPDATE business_books.documents SET cancelled_reason=$3 WHERE company=$1 AND id=$2",d.id,text(b.reason,300,true));
      }else{
        check(buyer,"The customer is archived.");
        if(next==="confirmed")check(d.due>=today(),"Delivery date has passed.");
        if(next==="ready")check(!await one(`SELECT 1 FROM business_books.documents WHERE company=$1 AND order_id=$2
          AND kind='purchase' AND state NOT IN ('rejected','cancelled') AND delivery<>'received'`,d.id),"Receive outstanding purchases first.",409);
        if(next==="completed"){
          allow(cashier(role));
          check(invoice?.state==="issued"&&!invoice.disputed&&invoice.delivery==="delivered"&&outstanding(invoice)===0,
            "Complete delivery and settle the invoice before closing.",409);
        }
      }
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_order_stage','business_books',$2,$3)",
        [actor,d.id,{businessId:company,from:d.state,to:next}]);
      return transition(next);
    }
    const linkedOrder=sale&&d.source?await one("SELECT state FROM business_books.documents WHERE company=$1 AND id=$2 AND kind='order'",d.source):null;
    if(op==="followUp"||op==="completeFollowUp"){
      edit();check(sale&&d.state==="issued","Choose an issued invoice.");
      if(op==="followUp"){
        const day=date(b.day);
        check(day>=today()&&outstanding(d)>0&&!d.disputed,"Choose today or a later date for an open invoice.");
        const task=await one(`INSERT INTO business_books.follow_ups(company,document,actor,day,subject)
          VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id`,d.id,actor,day,text(b.subject,160,true));
        check(task,"A follow-up is already scheduled for that date.",409);
        return record(task.id);
      }
      check(uuid(b.task)&&await one(`UPDATE business_books.follow_ups SET completed_at=now(),completed_by=$4
        WHERE company=$1 AND document=$2 AND id=$3 AND completed_at IS NULL RETURNING id`,d.id,b.task,actor),"Refresh your follow-ups.",409);
      return record(b.task);
    }
    if(op==="cancelRemainder"){
      allow(cashier(role));
      check(sale&&d.state==="issued"&&d.delivery==="partial"&&!d.disputed&&!await one(
        "SELECT 1 FROM business_books.dispatch_closures WHERE company=$1 AND document=$2",d.id),"Review the partial delivery.",409);
      const reason=text(b.reason,240,true),units:Record<string,number>={};
      const dispatched=(await db.query(`SELECT item,sum(quantity)::int AS n FROM business_books.fulfilments
        WHERE company=$1 AND document=$2 AND kind='dispatch' GROUP BY item`,[company,d.id])).rows;
      check(dispatched.reduce((n,x)=>n+x.n,0)===b.expected,"Dispatch changed. Refresh before cancelling.",409);
      for(const line of d.body.lines){
        const remaining=integer(line.quantity-(dispatched.find(x=>x.item===line.item)?.n||0));
        if(!remaining)continue;
        units[line.item]=remaining;
        const product=await item(line.item);
        if(product.kind!=="stock")continue;
        check(await one(`UPDATE business_books.items SET reserved=reserved-$3 WHERE company=$1 AND id=$2
          AND reserved>=$3 RETURNING id`,line.item,remaining),"Reserved stock changed.",409);
        await one(`INSERT INTO business_books.movements(company,document,item,quantity,cost,kind)
          VALUES($1,$2,$3,$4,0,'release')`,d.id,line.item,-remaining);
      }
      check(Object.keys(units).length,"No remaining units.");
      await one("INSERT INTO business_books.dispatch_closures(company,document,actor,reason,units) VALUES($1,$2,$3,$4,$5)",d.id,actor,reason,units);
      return record(d.id);
    }
    if(op==="fulfil"){
      edit();check(!d.closed_at,"Purchase is closed.",409);
      const kind=choose(b.kind,["receipt","dispatch","customer_return","supplier_return"]) as import("./model").Fulfilment["kind"];
      if(kind==="supplier_return"||kind==="customer_return")allow(cashier(role));
      if(kind==="dispatch")check(!await one("SELECT 1 FROM business_books.dispatch_closures WHERE company=$1 AND document=$2",d.id),"Remaining dispatch cancelled.",409);
      if(linkedOrder&&kind==="dispatch")check(linkedOrder.state==="ready","Mark the order ready before dispatch.",409);
      await fulfil(db,{company,actor,request:key},d,{item:await item(b.item),quantity:b.quantity,expected:b.expected,
        reference:text(b.reference,100,true).toUpperCase(),kind});
      return record(d.id);
    }
    if(op==="issueDraft"){
      edit();
      check(sale&&d.state==="draft"&&d.draft_revision===b.revision,"Review the latest draft before issuing.",409);
      check(d.due>=today(),"Update the due date before issuing.");
      const buyer=await one("SELECT name,details FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived FOR SHARE",d.contact);
      check(buyer&&buyer.name===d.body.contact&&(buyer.details.email??"")===(d.body.email??"")&&
        (buyer.details.address??"")===(d.body.address??"")&&!!d.body.managementOnly===a.managementOnly&&d.body.company===a.name&&d.body.brand===a.brand,
        "Review and save a new draft snapshot after identity or customer changes.",409);
      await one("UPDATE business_books.documents SET issued=$3,state='issued' WHERE company=$1 AND id=$2",d.id,today());
      return record(d.id);
    }
    if(op==="cancelInvoice"){
      allow(d.state==="draft"?editor(role):cashier(role));
      check(sale&&["draft","issued"].includes(d.state)&&!d.disputed&&!d.source&&!d.series&&!d.repeat_state&&
        !d.paid&&!d.credited&&d.delivery==="open"&&b.revision===d.draft_revision&&b.expectedState===d.state,
        "The invoice changed or is linked to another record.",409);
      check(!await one(`SELECT 1 FROM business_books.payments WHERE company=$1 AND document=$2
        UNION ALL SELECT 1 FROM business_books.credit_notes WHERE company=$1 AND document=$2`,d.id),"Financial history requires separate review.",409);
      await one(`UPDATE business_books.documents SET cancelled_reason=$3,state='cancelled',link_digest=NULL,guest_digest=NULL,guest_slot=NULL,
        request_expires_at=NULL,reminder_user=NULL,reminder_consent_at=NULL,reminder_days='{}' WHERE company=$1 AND id=$2`,d.id,text(b.reason,300,true));
      return record(d.id);
    }
    if(op==="correctDetails"){
      allow(cashier(role));
      check(sale&&d.state==="issued"&&!d.disputed,"Choose an issued invoice without a dispute.");
      const field=choose(b.field,["customerOrder","deliveryTerms"]);
      const revision=integer(b.revision,1000,1);
      const prior=await one("SELECT coalesce(max(revision),0) AS last FROM business_books.invoice_corrections WHERE company=$1 AND document=$2",d.id);
      check(revision===prior.last+1,"Review the latest invoice corrections before continuing.",409);
      await one(`INSERT INTO business_books.invoice_corrections(company,document,actor,revision,field,value,reason)
        VALUES($1,$2,$3,$4,$5,$6,$7)`,d.id,actor,revision,field,text(b.value,field==="customerOrder"?80:300,true),text(b.reason,300,true));
      return record(d.id);
    }
    if(op==="markSent"){
      edit();check(sale&&d.state==="issued"&&!d.sent_at&&!d.disputed,"Choose an unsent, issued invoice.",409);
      await one("UPDATE business_books.documents SET sent_at=now() WHERE company=$1 AND id=$2",d.id);
      return record(d.id);
    }
    if(op==="testDispatch"){
      edit();check(await syntheticBooks(db),"Available only in the isolated test workspace.",403);
      const channel=choose(b.channel,["email","whatsapp"]);
      check(d.shared&&!d.disputed&&(sale&&d.state==="issued"&&d.request_expires_at&&Date.parse(d.request_expires_at)>Date.now()||
        d.kind==="quote"&&d.state==="sent"&&d.due>=today()),"Create an active private link first.",409);
      const buyer=await one("SELECT details FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived",d.contact);
      check(buyer?.details[channel]&&(channel!=="email"||buyer.details.email===d.body.email),"Check the contact and current document details.");
      if(b.payment!=null)check(sale&&cashier(role)&&uuid(b.payment)&&await one("SELECT 1 FROM business_books.payments WHERE company=$1 AND document=$2 AND id=$3 AND reversed_at IS NULL",d.id,b.payment),"Choose a current receipt.");
      await one("INSERT INTO raviion_demo.document_dispatch(company,document,request,actor,channel,payment) VALUES($1,$2,$3,$4,$5,$6)",d.id,key,actor,channel,b.payment??null);
      return record(b.payment??d.id);
    }
    if(op==="expenseCycle"){
      allow(cashier(role));check(d.kind==="expense"&&d.state==="issued"&&d.next_expense&&d.next_expense===b.cycle,"Check the current expense cycle.",409);
      const cycle=d.next_expense;
      if(b.stop===true){
        await one("UPDATE business_books.documents SET next_expense=NULL WHERE company=$1 AND id=$2",d.id);return record(d.id);
      }
      check(cycle<=today(),"This expense is not due yet.");
      if(d.body.vendor)check(await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived",d.body.vendor),"Supplier archived.");
      if(d.body.employee)check(await one("SELECT 1 FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active'",d.body.employee),"Employee inactive.");
      const result=await create("expense",{...d.body,expenseDate:cycle,reference:d.number+"-"+cycle},d.total,cycle,d.currency,null,null,d.project,d.branch);
      await one("UPDATE business_books.documents SET cost_month=$3,expense_cycle=$3,parent_expense=$4 WHERE company=$1 AND id=$2",result.id,cycle,d.id);
      await one("UPDATE business_books.documents SET next_expense=$3 WHERE company=$1 AND id=$2",d.id,nextCycle(cycle,d.body.expenseDate!,"monthly",null,null));
      return result;
    }
    if(op==="reviewClaim"){
      allow(reviewer(role)&&actor!==d.author);
      check(d.kind==="expense"&&d.body.claim&&d.state==="pending"&&!d.claim_reviewer&&
        await one("SELECT 1 FROM business_books.evidence WHERE company=$1 AND entity=$2 AND kind='expense'",d.id),"Attach the receipt and check the current claim.",409);
      await one("UPDATE business_books.documents SET claim_reviewer=$3 WHERE company=$1 AND id=$2",d.id,actor);
      return record(d.id);
    }
    if(op==="approve"||op==="reject"){
      allow(reviewer(role));
      if(d.kind==="expense"&&d.body.claim){
        allow(actor!==d.author);
        if(op==="approve"){
          allow(cashier(role)&&!!d.claim_reviewer&&actor!==d.claim_reviewer);
          check(await one("SELECT 1 FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active'",d.body.employee),"Employee inactive.");
        }
      }
      if(op==="reject"&&d.kind==="expense")await one("UPDATE business_books.documents SET decision_reason=$3,next_expense=NULL WHERE company=$1 AND id=$2",d.id,text(b.reason,300,true));
      if(op==="approve"&&d.kind==="bill"&&d.source){
        const po=await document(d.source);
        if(po.order_id||po.body.matched)check(po.delivery==="received"&&d.supplier_reference&&po.total===d.total&&po.currency===d.currency&&po.contact===d.contact&&
          !await unresolved(one,po.id),
          "Match all goods and resolve supplier returns before approval.",409);
      }
      check(d.state==="pending","This decision has already been made.",409);
      check(actor!==d.author||role==="owner"&&settings.approval==="Owner operated","A different reviewer is required.",403);
      if(op==="approve"&&d.kind==="expense"&&d.body.cardTransaction){
        allow(cashier(role));
        check(await one(`SELECT 1 FROM business_card_transactions t JOIN business_cards c ON c.id=t.business_card_id
          WHERE c.business_account_id=$1 AND t.id=$2 AND t.status='settled' AND t.amount_minor=$3 AND t.currency=$4
          AND upper(btrim(t.provider_ref))=$5 AND (t.created_at AT TIME ZONE 'UTC')::date=$6::date FOR SHARE OF t,c`,
          d.body.cardTransaction,d.total,d.currency,d.origin_ref,d.body.expenseDate),"Review the settled card transaction again.",409);
        await one(`INSERT INTO business_books.payments(company,document,amount,reference,method,recorded_by,balance_after,issuer_role)
          VALUES($1,$2,$3,$4,'Card',$5,0,$6)`,d.id,d.total,"CARD-"+d.body.cardTransaction.toUpperCase(),actor,role);
        await one("UPDATE business_books.documents SET paid=total WHERE company=$1 AND id=$2",d.id);
      }
      await one("UPDATE business_books.documents SET reviewer=$3 WHERE company=$1 AND id=$2",d.id,actor);
      return transition(op==="reject"?"rejected":purchase?"approved":"issued");
    }
    if(op==="requestInvoice"||op==="revokeInvoice"||op==="reminders"){
      allow(cashier(role));
      check(sale&&d.state==="issued","Choose an issued invoice.");
      const days=op==="reminders"?b.days:[];
      check(Array.isArray(days)&&days.length<=7&&new Set(days).size===days.length&&days.every(v=>reminderDays.includes(v)),"Check the reminder days.");
      const receiptOnly=op==="requestInvoice"&&b.receiptOnly===true;
      if(op==="requestInvoice"||days.length){
        if(receiptOnly){
          check(!d.disputed&&outstanding(d)===0&&!b.guest&&await one("SELECT 1 FROM business_books.payments WHERE company=$1 AND document=$2 AND reversed_at IS NULL",d.id),
            "Choose a settled invoice with a confirmed receipt.");
        }else check(!d.disputed&&outstanding(d)>0&&(!days.length||!d.receipt_only),"Choose an open, undisputed invoice.");
        check(await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived",d.contact),"The customer is archived.");
      }
      if(op==="reminders"){
        check(!days.length||d.body.email,"This invoice needs a customer email for in-app reminders.");
        await one(`UPDATE business_books.documents SET reminder_days=$3,
          reminder_consent_at=CASE WHEN cardinality($3::integer[])=0 OR NOT ($3 <@ reminder_days) THEN NULL ELSE reminder_consent_at END,
          reminder_user=CASE WHEN cardinality($3::integer[])=0 OR NOT ($3 <@ reminder_days) THEN NULL ELSE reminder_user END
          WHERE company=$1 AND id=$2`,d.id,days);
        return record(d.id);
      }
      const token=op==="requestInvoice"?randomBytes(32).toString("hex"):null;
      const digest=token?createHash("sha256").update(token).digest("hex"):null;
      const ttl=token?integer(b.validDays,90,1):0;
      const guest=token&&b.guest===true?randomBytes(32).toString("hex"):null;
      if(guest)check(await syntheticBooks(db),"Guest simulation is restricted to the isolated lab.",403);
      await one(`UPDATE business_books.documents SET link_digest=$3,viewed_at=NULL,reminder_user=NULL,reminder_consent_at=NULL,
        receipt_only=$6,guest_digest=$5,guest_slot=CASE WHEN $5::text IS NOT NULL THEN uuid_generate_v4() ELSE NULL END,
        request_expires_at=CASE WHEN $4::int>0 THEN now()+$4::int*interval '1 day' ELSE NULL END
        WHERE company=$1 AND id=$2`,d.id,digest,ttl,guest?createHash("sha256").update(guest).digest("hex"):null,receiptOnly);
      return {...await record(d.id),token:guest?token+"."+guest:token};
    }
    if(op==="refund"){
      allow(cashier(role));
      check(sale&&d.state==="issued"&&!d.disputed&&uuid(b.payment),"Choose a confirmed invoice receipt.");
      const amount=integer(b.amount,9e12,1),reason=text(b.reason,300,true),reference=text(b.reference,100,true).toUpperCase();
      check(b.confirmed===true,"Confirm that the refund was completed externally.");
      const payment=await one(`SELECT (p.amount-coalesce((SELECT sum(r.amount) FROM business_books.refunds r
        WHERE r.company=p.company AND r.payment=p.id),0))::float8 AS available FROM business_books.payments p
        WHERE p.company=$1 AND p.id=$2 AND p.document=$3 AND p.reversed_at IS NULL FOR UPDATE`,b.payment,d.id);
      check(payment&&amount<=payment.available&&amount<=d.paid,"Amount exceeds the refundable receipt balance.",409);
      // A completed refund is also a price concession. Keep the open debt
      // unchanged by reducing net receipts and crediting the same amount.
      await one("UPDATE business_books.documents SET paid=paid-$3,credited=credited+$3,refunded=refunded+$3 WHERE company=$1 AND id=$2",d.id,amount);
      const credit=await one(`INSERT INTO business_books.credit_notes(company,document,amount,reason,actor,balance_after)
        VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,d.id,amount,reason,actor,outstanding(d));
      await one(`INSERT INTO business_books.refunds(company,document,payment,credit,amount,issued_by,reference,reason)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,d.id,b.payment,credit.id,amount,actor,reference,reason);
      await db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_refund_receipt','business_books',$2,$3)`,
        [actor,d.id,{businessId:company,payment:b.payment,credit:credit.id}]);
      return record(d.id);
    }
    if(op==="credit"||op==="reverseCredit"){
      allow(cashier(role));
      check(sale&&d.state==="issued"&&!d.disputed,"Choose an issued, undisputed invoice.");
      const reason=text(b.reason,300,true);
      let amount:number,original:string|null=null;
      if(op==="reverseCredit"){
        check(uuid(b.note));
        check(!await one("SELECT 1 FROM business_books.refunds WHERE company=$1 AND credit=$2",b.note),
          "An external refund cannot be undone as a credit.",409);
        const note=await one(`SELECT amount::float8 FROM business_books.credit_notes n
          WHERE n.company=$1 AND n.document=$2 AND n.id=$3 AND n.reverses IS NULL AND NOT EXISTS
          (SELECT 1 FROM business_books.credit_notes r WHERE r.company=n.company AND r.reverses=n.id)`,d.id,b.note);
        check(note,"Credit unavailable or already reversed.",409);
        amount=note.amount;original=b.note;
      }else{
        amount=integer(b.amount,9e12,1);
        check(amount<=outstanding(d),"Credit exceeds the unpaid balance. Review any refund separately.",409);
      }
      const change=original?-amount:amount;
      await one(`UPDATE business_books.documents SET credited=credited+$3,
        link_digest=CASE WHEN receipt_only THEN NULL ELSE link_digest END,
        request_expires_at=CASE WHEN receipt_only THEN NULL ELSE request_expires_at END,receipt_only=false
        WHERE company=$1 AND id=$2`,d.id,change);
      const credit=await one(`INSERT INTO business_books.credit_notes(company,document,amount,reason,actor,reverses,balance_after)
        VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,d.id,amount,reason,actor,original,outstanding(d)-change);
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_credit_entry','business_books',$2,$3)",
        [actor,credit.id,{businessId:company,invoice:d.id,reverses:original}]);
      return record(d.id);
    }
    if(op==="payment"){
      allow(cashier(role));
      check(d.state==="issued"&&!d.disputed,"Only issued, undisputed documents can be paid.");
      if(d.kind==="expense"&&d.body.claim){
        check(await one("SELECT 1 FROM business_employees WHERE business_account_id=$1 AND id=$2 AND status='active'",d.body.employee),"Review the employee status.");
        check(!await one(`SELECT 1 FROM business_books.documents s JOIN business_books.payment_plans p ON p.company=s.company AND p.document=s.id
          WHERE s.company=$1 AND (s.body->>'claimId'=$2 OR (s.body->'claimAmounts') ? $2) AND s.state<>'rejected' AND p.state IN ('review','approved','pending','failed')`,d.id),
          "Resolve the open payroll test for this claim first.",409);
      }
      if(d.kind==="bill"&&d.source)check(!await unresolved(one,d.source),
        "Review the supplier return before paying this bill.",409);
      const amount=integer(b.amount,9e12,1);
      check(amount<=outstanding(d),"Amount exceeds the outstanding balance.",409);
      const reference=text(b.reference,100,true).toUpperCase();
      const p=await one(`INSERT INTO business_books.payments(company,document,amount,reference,method,recorded_by,balance_after,issuer_role)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,d.id,amount,reference,choose(b.method,["Bank transfer","Cash","Card","Virtual account","Payment link","Other"]),actor,outstanding(d)-amount,role);
      await one("UPDATE business_books.documents SET paid=paid+$3 WHERE company=$1 AND id=$2",d.id,amount);
      return record(p.id);
    }
    edit();
    if(["schedule","pause","resume","stop","generate"].includes(op)){
      check(!linkedOrder,"Order invoices cannot repeat.");
      check(sale&&d.state==="issued"&&!d.series&&!d.body.stage&&d.body.lines.length>0,"Choose an original issued service invoice.");
      if(op==="generate"&&b.automatic===true){
        allow(cashier(role)&&await syntheticBooks(db));
        check(await one(`SELECT id FROM business_books.documents WHERE company=$1 AND id=$2 AND auto_issuer=$3
          AND ($4::date+auto_due_days)=$5::date`,d.id,actor,today(),date(b.due)),"Automatic schedule changed.",409);
      }
      if(op!=="stop"&&op!=="pause"){
        const contact=await one("SELECT name,details FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived",d.contact);
        const changed=contact&&(contact.name!==d.body.contact||
          (contact.details.email||"")!==(d.body.email||"")||(contact.details.address||"")!==(d.body.address||""));
        const blocked:GenerationReason|undefined=d.disputed?"dispute":!contact?"archived":changed?"contact_changed":undefined;
        const current=op==="generate"&&d.repeat_state==="active"&&d.next_issue&&d.next_issue===b.cycle&&
          d.next_issue<=today()&&(!d.repeat_end||d.next_issue<=d.repeat_end);
        if(current){
          let reason:GenerationReason|undefined=blocked;
          if(!reason){
            try{if(date(b.due)<today())reason="invalid_due";}
            catch(err){if(!(err instanceof BookError))throw err;reason="invalid_due";}
          }
          if(reason){
            const saved=await one(`INSERT INTO business_books.generation_failures(company,series,cycle,reason,actor)
              VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING series`,d.id,d.next_issue,reason,actor);
            if(saved)await db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
              VALUES($1,'book_generate_blocked','business_books',$2,$3)`,[actor,d.id,{businessId:company,cycle:d.next_issue,reason}]);
            return new BookError(generationReasons[reason]);
          }
        }
        if(blocked)throw new BookError(generationReasons[blocked]);
      }
      if(op==="schedule"){
        check(!d.repeat_state,"This invoice already has a schedule.",409);
        for(const line of d.body.lines)check((await item(line.item)).kind==="service","Recurring billing requires service items.");
        const first=date(b.first),end=b.end==null||b.end===""?null:date(b.end);
        check(first>=today()&&(!end||end>=first),"Check the first and last dates.");
        const frequency=choose(b.frequency??"monthly",[...frequencies]) as Frequency;
        const days=frequency==="custom"?integer(b.days,365,1):null;
        const automatic=b.automatic===true;
        if(automatic)allow(cashier(role)&&await syntheticBooks(db));
        await one(`UPDATE business_books.documents SET auto_issuer=$7,auto_due_days=$8,repeat_state='active',next_issue=$3,repeat_start=$3,
          repeat_frequency=$4,repeat_days=$5,repeat_end=$6 WHERE company=$1 AND id=$2`,d.id,first,frequency,days,end,automatic?actor:null,automatic?integer(b.dueDays,365):null);
      }else if(op==="generate"){
        check(d.repeat_state==="active"&&d.next_issue===b.cycle&&d.next_issue&&d.next_issue<=today()&&
          (!d.repeat_end||d.next_issue<=d.repeat_end),"This cycle is not due.",409);
        const due=date(b.due);check(due>=today(),"Select today or later.");
        const anchor=d.repeat_start??d.next_issue;
        const next=nextCycle(d.next_issue,anchor,d.repeat_frequency??"monthly",d.repeat_days,d.repeat_end);
        const result=await create("invoice",{...d.body,replacementOf:undefined,reference:d.number+" / "+d.next_issue},d.total,due,d.currency,d.contact,null,d.project,d.branch);
        await one("UPDATE business_books.documents SET series=$3,cycle=$4 WHERE company=$1 AND id=$2",result.id,d.id,d.next_issue);
        await one(`UPDATE business_books.documents SET repeat_start=$3,next_issue=$4::date,
          repeat_state=CASE WHEN $4::date IS NULL THEN 'cancelled' ELSE 'active' END,
          completed_at=CASE WHEN $4::date IS NULL THEN now() END WHERE company=$1 AND id=$2`,d.id,anchor,next);
        return result;
      }else{
        check(op==="stop"?["active","paused"].includes(d.repeat_state||""):d.repeat_state===(op==="pause"?"active":"paused"),"Schedule changed.",409);
        await one("UPDATE business_books.documents SET repeat_state=$3 WHERE company=$1 AND id=$2",d.id,op==="stop"?"cancelled":op==="pause"?"paused":"active");
      }
      return record(d.id);
    }
    if(op==="convert"||op==="splitQuote"||op==="issueMilestones"){
      check(d.kind==="quote"&&d.state==="accepted","Choose an accepted quotation.",409);
      check(await one("SELECT 1 FROM business_books.contacts WHERE company=$1 AND id=$2 AND NOT archived",d.contact),"The customer is archived.");
      if(op!=="convert"){
        for(const line of d.body.lines)check((await item(line.item)).kind==="service","Staged billing requires a service quotation.");
      }
    }
    if(op==="issueMilestones"){
      check(Array.isArray(b.plan)&&b.plan.length>=2&&b.plan.length<=maximumMilestones,"Choose between 2 and 12 milestones.");
      const plan=b.plan.map(raw=>{
        const row=data(raw);
        return {amount:integer(row.amount,d.total,1),label:text(row.label,64,true),due:date(row.due)};
      });
      const invoices=milestoneInvoices(d.body,d.total,d.number,plan,today());
      const ids:string[]=[];
      for(const {snapshot,amount,due} of invoices){
        const next=await create("invoice",snapshot,amount,due,d.currency,d.contact,d.id,d.project,d.branch,false);
        ids.push(next.id);
      }
      await one("UPDATE business_books.documents SET state='converted',link_digest=NULL WHERE company=$1 AND id=$2",d.id);
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_invoice_milestones','business_books',$2,$3)",
        [actor,d.id,{businessId:company,invoices:ids}]);
      return record(ids[0]);
    }
    if(op==="splitQuote"){
      const due=date(b.due),finalDue=date(b.finalDue);
      check(due>=today()&&finalDue>due,"Choose a later date for the balance.");
      const [first,last]=serviceStages(d.body,d.total,d.number);
      const deposit=await create("invoice",first,d.body.deposit,due,d.currency,d.contact,d.id,d.project,d.branch,false);
      const balance=await create("invoice",last,d.total-d.body.deposit,finalDue,d.currency,d.contact,d.id,d.project,d.branch,false);
      await one("UPDATE business_books.documents SET state='converted',link_digest=NULL WHERE company=$1 AND id=$2",d.id);
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_invoice_pair','business_books',$2,$3)",
        [actor,d.id,{businessId:company,deposit:deposit.id,balance:balance.id}]);
      return record(deposit.id);
    }
    if(op==="convert"||op==="bill"){
      const quote=op==="convert";
      check(quote?d.kind==="quote"&&d.state==="accepted":purchase&&d.state==="approved","Check the original document status.",409);
      const due=date(b.due);check(due>=today(),"Choose today or later.");
      if(!quote){
        const matched=d.order_id||d.body.matched;
        const ref=matched?text(b.supplierReference,100,true):null;
        if(matched){
          check(d.delivery==="received"&&!await unresolved(one,d.id),
            "Receive all goods and review returns before matching the bill.",409);
          check(integer(b.supplierTotal,9e12,1)===d.total,"Match the supplier total to the approved purchase.",409);
        }
        const bill=await create("bill",d.body,d.total,due,d.currency,d.contact,d.id,d.project,d.branch);
        await one(`UPDATE business_books.documents SET supplier_reference=$3,
          credited=(SELECT coalesce(sum(r.amount),0) FROM business_books.return_decisions r
            JOIN business_books.fulfilments f ON f.company=r.company AND f.request=r.movement
            WHERE r.company=$1 AND f.document=$4) WHERE company=$1 AND id=$2`,bill.id,ref,d.id);
        return bill;
      }
      await one("UPDATE business_books.documents SET state='converted' WHERE company=$1 AND id=$2",d.id);
      return create("invoice",{...d.body,quotation:d.number},d.total,due,d.currency,d.contact,d.id,d.project,d.branch);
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
      if(b.note!==undefined){
        const detail=data(b.note);
        const note={subject:text(detail.subject,100,true),message:text(detail.message,1200,true),reference:text(detail.reference,100)};
        const sealed=encryptPii(JSON.stringify(note),["books-dispute",company,d.id,key].join(":"));
        await one("INSERT INTO business_books.dispute_notes(company,document,request,actor,event,note) VALUES($1,$2,$3,$4,$5,$6)",d.id,key,actor,op,sealed);
      }
      await one("UPDATE business_books.documents SET disputed=$3 WHERE company=$1 AND id=$2",d.id,!d.disputed);return record(d.id);
    }
    if(op==="void"){
      allow(cashier(role));check(!linkedOrder,"Review the linked order first.",409);check(!["active","paused"].includes(d.repeat_state||""),"Cancel the schedule first.");check(sale&&d.state==="issued"&&!d.paid&&!d.credited&&d.delivery==="open"&&!d.disputed,"Release any reservation and resolve payments first.");
      return transition("void");
    }
    if(["receive","reserve","release","deliver"].includes(op)){
      if(linkedOrder&&op==="deliver"||purchase&&(d.order_id||d.body.matched)&&op==="receive")throw new BookError("Use the line quantities on this order.",409);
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
          check(!d.body.discount&&!d.body.extra,"Use line discounts and separate delivery costs for stock.");
        }else if(reserve){held=q;}
        else if(release){held=-q;}
        else{
          check(d.delivery==="reserved","Reserve the stock before delivery.");
          held=-q;qty=-q;cost=-portion(i.valuation,q,i.quantity);
        }
        check(i.reserved+held<=mainStock(i)+qty,"Insufficient available stock.",409);
        integer(i.valuation+cost);integer(i.quantity+qty,2e9);
        await one("UPDATE business_books.items SET quantity=quantity+$3,reserved=reserved+$4,valuation=valuation+$5 WHERE company=$1 AND id=$2",i.id,qty,held,cost);
        await one("INSERT INTO business_books.movements(company,document,item,quantity,cost,kind) VALUES($1,$2,$3,$4,$5,$6)",d.id,i.id,qty||held,cost,op);
      }
      await one("UPDATE business_books.documents SET delivery=$3 WHERE company=$1 AND id=$2",d.id,receive?"received":reserve?"reserved":release?"open":"delivered");
      return record(d.id);
    }
    throw new BookError("This action is unavailable for the current document.",409);
  });
    // A blocked due cycle persists only its explanation, never an invoice or a
    // successful command. Other exceptions still roll back the full transaction.
    if(outcome instanceof BookError)throw outcome;
    return outcome;
  }catch(e){
    if((e as {code?:string}).code==="P5001")throw new BookError("Test plan limit reached. Review usage in Preferences.",409);
    if((e as {code?:string}).code==="23505")throw new BookError("This record or reference already exists.",409);
    throw e;
  }
}

export async function disputeHistory(scope:Scope,document:unknown){
 check(uuid(document));
 return withTransaction(async db=>{
  const rights=await access(db,scope);
  check(cashier(rights.role),"Access denied.",403);
  check((await db.query("SELECT 1 FROM business_books.documents WHERE company=$1 AND id=$2 AND kind='invoice'",[scope.company,document])).rowCount,"Invoice unavailable.",404);
  const {rows}=await db.query(`SELECT n.request,n.note,n.event,n.created_at FROM business_books.dispute_notes n
    JOIN business_books.documents d ON d.company=n.company AND d.id=n.document AND d.kind='invoice'
    WHERE n.company=$1 AND n.document=$2 ORDER BY n.created_at DESC LIMIT 20`,[scope.company,document]);
  await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'book_dispute_read','business_books',$2,$3)",[scope.actor,document,{businessId:scope.company}]);
  return {entries:rows.map(r=>({...JSON.parse(decryptPii(r.note,["books-dispute",scope.company,document,r.request].join(":"))),event:r.event,created:r.created_at}))};
 });
}
