import {runAutomaticInvoices} from "./automatic";
import {customerRecord} from "./customerRecords";
import {reviewInvoice,invoiceReminders} from "./collection";
import {today} from "./model";
import {customerSummary} from "./contacts";
import {randomUUID} from "node:crypto";
import {beforeAll,describe,expect,it} from "vitest";
import {query} from "@/lib/db";
import {command,read} from "./service";
import {respond} from "./quote";
import {manageBooks} from "./admin";
import {evidence} from "./evidence";
import {cycleSummary,budgetSummary,projectSummary,mainStock,supplierSummary} from "./workflows";
import {alerts,groups} from "./intelligence";
import {orderResult,report,aging,recognised} from "./report";

const actor=randomUUID(),company=randomUUID(),other=randomUUID(),member=randomUUID();
const scope={actor,company};
const send=async(action:string,b:Record<string,unknown>={},user=actor,key:string=randomUUID())=>
  (await command({company,actor:user},{action,...b},key)).id;
const due="2099-01-01",currency="NGN";
const contact=(name:string,kind="customer")=>send("contact",{kind,name});
const item=(sku:string,kind="service")=>send("item",{sku,kind,name:sku,unit:"each",currency,price:100});
const issue=(action:string,contact:string,item:string,price:number,extra={})=>send(action,{due,currency,contact,lines:[{item,quantity:1,price}],...extra});
const pay=(id:string,amount:number)=>send("payment",{id,amount,method:"Cash",reference:randomUUID()});

describe.skipIf(!process.env.DATABASE_URL)("business books",()=>{
 beforeAll(async()=>{
   const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND (inet_server_addr() IS NULL OR inet_server_addr()='127.0.0.1') AS ok");
   if(!db.ok)throw Error("Synthetic database only");
   for(const id of [actor,member])await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Fixture',2,'verified',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
   for(const id of [company,other])await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,kyb_status,business_type) VALUES($1,$2,'Test Business','verified','sme')",[id,actor]);
   await query("INSERT INTO business_team_members(business_account_id,user_id,role,invited_by) VALUES($1,$2,'finance',$3)",[company,member,actor]);
 });
 it("keeps quotes out of revenue, converts once and handles instalments, retries and reversal",async()=>{
   const customer=await contact("Studio"),service=await item("Design");
   const q=await issue("quote",customer,service,100000000,{depositRate:7000});
   expect(report(await read(scope),currency).invoiced).toBe(0);
   await send("send",{id:q});await send("accept",{id:q});
   const id=await send("convert",{id:q,due});
   await expect(send("convert",{id:q,due})).rejects.toThrow();
   const data={id,method:"Cash",reference:"order-01",amount:70000000},key=randomUUID();
   const payments=await Promise.all([send("payment",data,actor,key),send("payment",data,actor,key)]);
   expect(payments[0]).toBe(payments[1]);
   expect(report(await read(scope),currency).receivable).toBe(30000000);
   expect(aging((await read(scope)).documents,currency,"2099-02-01")).toEqual([0,0,30000000,0,0]);
   await expect(pay(id,30000001)).rejects.toThrow();
   const p=await pay(id,30000000);
   expect(report(await read(scope),currency).receivable).toBe(0);
   const receipts=(await read(scope)).payments;
   expect(receipts.find(x=>x.id===payments[0])?.balance_after).toBe(30000000);
   expect(receipts.find(x=>x.id===p)?.balance_after).toBe(0);
   expect(new Set(receipts.map(x=>x.receipt_no)).size).toBe(2);
   await send("reverse",{id:p,reason:"Returned transfer"});
   await expect(send("reverse",{id:p,reason:"Replay"})).rejects.toThrow();
   expect(report(await read(scope),currency).receivable).toBe(30000000);
   expect(aging((await read(scope)).documents,currency,"2099-02-01")).toEqual([0,0,30000000,0,0]);
   expect((await query("SELECT id FROM transactions WHERE user_id=$1",[actor])).rowCount).toBe(0);
 });
 it("tracks procurement, weighted cost, held units and delivery independently of payment",async()=>{
   const supplier=await contact("Factory","supplier"),stock=await item("Linen","stock"),client=await contact("Hotel");
   const po=await issue("purchase",supplier,stock,120000000,{project:"Hotel"});
   await expect(send("approve",{id:po})).rejects.toThrow();
   await send("approve",{id:po},member);
   const bill=await send("bill",{id:po,due});await send("approve",{id:bill},member);
   await send("receive",{id:po});await expect(send("receive",{id:po})).rejects.toThrow();
   const id=await issue("invoice",client,stock,200000000,{project:"Hotel",commission:500});
   await pay(id,140000000);await send("reserve",{id});await send("deliver",{id});
   await expect(send("deliver",{id})).rejects.toThrow();
   await pay(id,60000000);
   for(const [category,amount] of [["Delivery",10000000],["Operating",5000000]]){
     const exp=await send("expense",{amount,name:"Example",due,category,reference:randomUUID(),project:"Hotel",currency});
     await send("approve",{id:exp},member);
   }
   const manager=randomUUID();
   await query("INSERT INTO business_employees(id,business_account_id,full_name,phone,network,created_by) VALUES($1,$2,'Manager','08050011110','mtn',$3)",[manager,company,actor]);
   const project=await send("project",{name:"Hotel",contract:200000000,budget:160000000,customer:client,manager,currency,starts:"2026-01-01",ends:due});
   const desk=await read(scope);
   expect(projectSummary(desk,desk.operations!.projects.find(p=>p.id===project)!)).toMatchObject({gross:70000000,contribution:55000000,remaining:15000000,estimated:true});
   await expect(send("projectStage",{id:project,close:true})).rejects.toThrow();
   await expect(issue("invoice",await contact("Incorrect project"),stock,1000,{project:"Hotel"})).rejects.toThrow();
   expect(desk.items.find(i=>i.id===stock)?.quantity).toBe(0);
   expect(report(desk,currency,"Hotel")).toMatchObject({commission:10000000,contribution:55000000,stockCost:120000000});
   expect(report(desk,"USD").invoiced).toBe(0);
 });
 it("generates each service period once and enforces paused and cancelled states",async()=>{
   const id=await issue("invoice",await contact("Monthly"),await item("Maintenance"),5000);
   const cycle=new Date().toISOString().slice(0,10);
   await send("schedule",{id,first:cycle});
   await send("pause",{id});
   await expect(send("generate",{id,cycle,due})).rejects.toThrow();
   await send("resume",{id});
   const attempts=await Promise.allSettled([send("generate",{id,cycle,due}),send("generate",{id,cycle,due})]);
   expect(attempts.filter(x=>x.status==="fulfilled")).toHaveLength(1);
   expect((await read(scope)).documents.filter(x=>x.series===id)).toHaveLength(1);
   await send("stop",{id});await expect(send("resume",{id})).rejects.toThrow();
 });
 it("checks employee status, approval, period uniqueness and partial net pay",async()=>{
   const employee=randomUUID();
   await query("INSERT INTO business_employees(id,business_account_id,full_name,phone,network,created_by) VALUES($1,$2,'Test','08030000000','mtn',$3)",[employee,company,actor]);
   const body={employee,due,period:"2026-12",currency,base:10000,allowances:500,bonus:200,incentive:500,deductions:1000};
   const id=await send("payroll",body);
   await expect(send("payroll",body)).rejects.toThrow();
   await expect(pay(id,100)).rejects.toThrow();
   await send("approve",{id},member);
   await pay(id,10000);
   expect((await read(scope)).documents.find(x=>x.id===id)).toMatchObject({paid:10000,total:10200});
   await query("UPDATE business_employees SET status='inactive' WHERE id=$1",[employee]);
   await expect(pay(id,200)).rejects.toThrow();
 });
 it("enforces independent access restoration and preserves readable history",async()=>{
   const first=randomUUID(),second=randomUUID();
   for(const id of [first,second,actor]){
     const email=id+"@example.invalid";
     if(id!==actor)await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Admin',$3)",[id,email,id.slice(0,8)]);
     await query("INSERT INTO admin_users(id,email,role) VALUES ($1,$2,'super_admin')",[id,email]);
   }
   const pause={plan:"read_only",reason:"Review requested"},resume={plan:"standard",reason:"Review completed"};
   await expect(manageBooks(actor,company,pause)).rejects.toThrow();
   await expect(manageBooks(member,company,pause)).rejects.toThrow();
   const summary=await manageBooks(first,company);
   expect(summary.summary).toMatchObject({members:1,units:0,investigations:0});
   expect(summary.summary).not.toHaveProperty("payments");
   await manageBooks(first,company,pause);
   expect((await read(scope)).plan).toBe("read_only");
   await expect(contact("Blocked")).rejects.toThrow();
   await expect(manageBooks(first,company,resume)).rejects.toThrow();
   await manageBooks(second,company,resume);
   expect((await query("SELECT 1 FROM audit_log WHERE entity_id=$1 AND action='books_access'",[company])).rowCount).toBe(2);
 });
 it("requires independent approval and enforces a shared test period without billing",async()=>{
   const trialCompany=randomUUID();
   await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,kyb_status,business_type) VALUES($1,$2,'Plan rehearsal','verified','sme')",[trialCompany,actor]);
   const {createApiKey}=await import("@/lib/business/apiKeyService");
   const {withTransaction}=await import("@/lib/db");
   const {admitInvoiceRead,catalogue}=await import("./trialTerms");
   const first=randomUUID(),second=randomUUID(),prior=process.env.BUSINESS_BOOKS;
   process.env.BUSINESS_BOOKS="true";
   try{
    for(const id of [first,second]){
      const email=id+"@example.invalid";
      await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Independent reviewer',$3)",[id,email,id.slice(0,8)]);
      await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'super_admin')",[id,email]);
    }
    const terms={name:"Starter",independentOnly:true,invoiceReports:true,currency:"USD",limits:{customers:1,products:1,branches:1,employees:1,users:1,invoices:1},monthly:10000,annual:100000,trialDays:14,graceDays:2,requests:1};
    const review=(staff:string,action:string,revision:number)=>manageBooks(staff,trialCompany,{plan:"offer",reason:"Synthetic plan approval",offer:{action,revision,terms}});
    terms.currency="INVALID";
    await expect(review(first,"propose",0)).rejects.toThrow(/Unsupported billing currency/);
    terms.currency="USD";
    await review(first,"propose",0);
    await expect(review(first,"approve",1)).rejects.toThrow(/another authorised/);
    await expect(query("INSERT INTO business_books.trial_decisions(company,revision,reviewer,approved) VALUES($1,1,$2,true)",[trialCompany,first])).rejects.toMatchObject({code:"23514"});
    await review(second,"approve",1);
    await expect(review(second,"approve",1)).rejects.toThrow();
    const key=await createApiKey(trialCompany,actor,"Accounting","sandbox");
    const grant=(version:number,cadence:string,credential:string|null=key.id)=>command({actor,company:trialCompany},{action:"sandboxPlan",credential,version,cadence,revision:1},randomUUID());
    await grant(0,"trial");
    const prefs={action:"settings",approval:"Owner operated",prefix:"TEST",template:"Classic",accent:"Indigo",terms:"",address:""};
    expect((await read({actor,company:trialCompany})).independentOnly).toBe(true);
    await expect(command({actor,company:trialCompany},prefs,randomUUID())).rejects.toThrow(/independent document/);
    const addCustomer=(name:string)=>command({actor,company:trialCompany},{action:"contact",kind:"customer",name},randomUUID());
    const customers=await Promise.allSettled([addCustomer("First fixture"),addCustomer("Second fixture")]);
    expect(customers.filter(x=>x.status==="fulfilled")).toHaveLength(1);
    await expect(addCustomer("Third fixture")).rejects.toThrow(/limit reached/);
    const addItem=(sku:string)=>command({actor,company:trialCompany},{action:"item",sku,name:sku,kind:"service",unit:"unit",price:100,currency},randomUUID());
    const {id:product}=await addItem("TESTSKU");
    await expect(addItem("TESTSKU2")).rejects.toThrow(/limit reached/);
    const customer=(await read({actor,company:trialCompany})).contacts[0].id;
    const invoice=()=>command({actor,company:trialCompany},{action:"invoice",contact:customer,due,currency,lines:[{item:product,quantity:1,price:100}]},randomUUID());
    await invoice();
    await expect(invoice()).rejects.toThrow(/limit reached/);
    const branch=(name:string)=>query("INSERT INTO business_books.units(company,name,kind,actor) VALUES($1,$2,'Branch',$3)",[trialCompany,name,actor]);
    await branch("Test North");
    await expect(branch("Test South")).rejects.toMatchObject({code:"P5001"});
    const hire=(phone:string)=>query("INSERT INTO business_employees(business_account_id,full_name,phone,network,created_by) VALUES($1,'Test',$2,'mtn',$3)",[trialCompany,phone,actor]);
    await hire("08000000001");
    await expect(hire("08000000002")).rejects.toMatchObject({code:"P5001"});
    await expect(query("INSERT INTO business_team_members(business_account_id,user_id,role,invited_by) VALUES($1,$2,'viewer',$3)",[trialCompany,member,actor])).rejects.toMatchObject({code:"P5001"});
    expect((await withTransaction(db=>catalogue(db,trialCompany))).usage).toEqual(terms.limits);
    const reads=await Promise.all([1,2].map(()=>withTransaction(db=>admitInvoiceRead(db,trialCompany,1))));
    expect(reads.filter(Boolean)).toHaveLength(1);
    await grant(1,"trial",null);
    expect((await read({actor,company:trialCompany})).preferences.approval).toBe("Independent");
    await expect(grant(2,"trial")).rejects.toThrow(/already used/);
    const hook=(body:Record<string,unknown>,user=actor)=>command({actor:user,company:trialCompany},body,randomUUID());
    const subscribe={action:"testSubscription",enabled:true,version:0};
    await expect(hook(subscribe,member)).rejects.toThrow();
    await hook(subscribe);
    await expect(hook(subscribe)).rejects.toThrow(/Refresh/);
    const attempt=(version:number,scenario:string,expected:number,key=randomUUID())=>command({actor,company:trialCompany},
      {action:"sandboxPlan",credential:keyId,version,cadence:"annual",revision:1,payment:{method:"card",scenario,expected,currency:"USD"}},key);
    const keyId=key.id;
    await expect(command({actor,company:trialCompany},{action:"sandboxPlan",credential:keyId,version:2,cadence:"annual",revision:1,payment:{method:"card",scenario:"approve",expected:100000,currency:"NGN"}},randomUUID())).rejects.toThrow(/Price changed/);
    await expect(attempt(2,"approve",1)).rejects.toThrow(/Price changed/);
    const token=randomUUID();
    await attempt(2,"decline",100000,token);
    expect((await attempt(2,"decline",100000,token)).replay).toBe(true);
    await expect(attempt(2,"approve",100000,token)).rejects.toThrow(/already used/);
    const race=await Promise.allSettled([attempt(2,"approve",100000),attempt(2,"approve",100000)]);
    expect(race.filter(x=>x.status==="fulfilled")).toHaveLength(1);
    await attempt(3,"decline",100000);
    const history=await withTransaction(db=>catalogue(db,trialCompany));
    expect(history.history).toMatchObject([{cadence:"annual",state:"active"},{cadence:"trial",requests:1,state:"ended"}]);
    expect(history.usedTrial).toBe(true);
    expect(history.invoices.map(x=>x.outcome)).toEqual(["failed","confirmed","failed"]);
    const event={action:"testDelivery",version:1,event:token,attempt:1,scenario:"fail"};
    await hook(event);
    await expect(hook(event)).rejects.toThrow(/unavailable/);
    const retry={...event,attempt:2,scenario:"receive"};
    const results=await Promise.allSettled([hook(retry),hook(retry)]);
    expect(results.filter(x=>x.status==="fulfilled")).toHaveLength(1);
    const inbox=(await read({actor,company:trialCompany})).sandboxPlan?.inbox;
    expect(inbox?.events.filter(x=>x.event===token).map(x=>x.outcome)).toEqual(["received","failed","queued"]);
    await hook({action:"testSubscription",enabled:false,version:1});
    await expect(hook({...event,version:2})).rejects.toThrow();
    expect(history.invoices.every(x=>x.amount===100000)).toBe(true);
    await review(first,"propose",1);
    await review(second,"reject",2);
    await expect(query("INSERT INTO business_books.trial_periods(company,version,revision,cadence) VALUES($1,2,2,'monthly')",[trialCompany])).rejects.toMatchObject({code:"23503"});
    const {currentAccess}=await import("./sandboxAccess");
    await withTransaction(async db=>{
      // PostgreSQL now() stays fixed throughout this transaction.
      for(const [version,age,state] of [[4,0,"grace"],[5,172799,"grace"],[6,172800,"expired"]] as const){
        await db.query(`INSERT INTO business_books.sandbox_access(company,version,actor,credential,created_at,expires_at)
           VALUES($1,$2,$3,$4,now()-interval '32 days',now()-make_interval(secs=>$5))`,[trialCompany,version,actor,key.id,age]);
        await db.query("INSERT INTO business_books.trial_periods(company,version,revision,cadence) VALUES($1,$2,1,'monthly')",[trialCompany,version]);
        expect((await currentAccess(db,trialCompany)).credential).toBe(state==="grace"?key.id:null);
        expect((await catalogue(db,trialCompany)).history[0].state).toBe(state);
      }
    });
    const renewed=await command({actor,company:trialCompany},{action:"sandboxPlan",credential:keyId,version:6,cadence:"monthly",revision:1,payment:{method:"wallet",scenario:"approve",expected:10000,currency:"USD"}},randomUUID());
    expect(renewed.replay).toBe(false);
    const priorSecret=process.env.SESSION_SECRET;
    process.env.SESSION_SECRET=randomUUID()+randomUUID();
    try{
    const {GET}=await import("@/app/api/v1/business/books/invoices/route");
    const summary=()=>GET(new Request("https://fixture.invalid/api/v1/business/books/invoices?view=summary",
      {headers:{authorization:"Bearer "+key.key}}));
    const report=await summary();
    expect(report.status).toBe(200);
    const grouped=await report.json();
    expect(grouped.summary).toHaveLength(1);
    expect(grouped.summary[0]).toMatchObject({currency,count:"1",total_minor:"100",paid_minor:"0"});
    expect(Object.keys(grouped.summary[0]).sort()).toEqual(["count","currency","paid_minor","state","total_minor"]);
    expect((await summary()).status).toBe(403);
    }finally{if(priorSecret===undefined)delete process.env.SESSION_SECRET;else process.env.SESSION_SECRET=priorSecret;}
    const retained=await read({company:trialCompany,actor});
    expect(retained.plan).toBe("standard");
    expect(retained.documents.some(d=>d.kind==="invoice")).toBe(true);
    expect(retained.sandboxPlan?.catalogue?.usage.invoices).toBe(0);
    expect(retained.sandboxPlan?.catalogue?.invoices[0]).toMatchObject({currency:"USD",method:"wallet",outcome:"confirmed"});
   }finally{if(prior===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=prior;}
 });
 it("keeps private quote fields hidden and consumes the decision link once",async()=>{
   const id=await issue("quote",await contact("Confidential"),await item("Advice"),5000,{notes:"Internal"});
   const share=async()=>(await command(scope,{action:"share",id},randomUUID()) as {token:string}).token;
   await send("send",{id});
   const old=await share();
   await send("revoke",{id});
   await expect(respond(old,"view")).rejects.toThrow();
   const token=await share();
   const detail=await respond(token,"view");
   expect(JSON.stringify(detail)).not.toMatch(/Confidential|Internal|commission/);
   const attempts=await Promise.allSettled([respond(token,"accept"),respond(token,"decline")]);
   expect(attempts.filter(x=>x.status==="fulfilled")).toHaveLength(1);
   await expect(respond(token,"view")).rejects.toThrow();
 });
 it("serialises conflicting corrections and preserves the issued invoice and receipt",async()=>{
   const id=await contact("Original Studio"),sku=await item("ContactCorrection");
   const invoice=await issue("invoice",id,sku,10000);
   const receipt=await pay(invoice,7000);
   const edit={id,kind:"customer",name:"Corrected Studio",revision:1,preferredCurrency:"USD",email:"studio@example.invalid"};
   const key=randomUUID();
   expect(await send("editContact",edit,actor,key)).toBe(id);
   expect(await send("editContact",edit,actor,key)).toBe(id);
   await expect(send("editContact",{...edit,kind:"supplier",revision:2})).rejects.toThrow();
   await expect(command({actor,company:other},{action:"editContact",...edit,revision:2},randomUUID())).rejects.toThrow();
   const changes=await Promise.allSettled(["East","West"].map(city=>send("editContact",{...edit,revision:2,city})));
   expect(changes.filter(r=>r.status==="fulfilled")).toHaveLength(1);
   const desk=await read(scope);
   expect(desk.contacts.find(c=>c.id===id)).toMatchObject({revision:3,name:edit.name});
   expect(desk.documents.find(d=>d.id===invoice)?.body.contact).toBe("Original Studio");
   expect(desk.payments.find(p=>p.id===receipt)?.balance_after).toBe(3000);
   expect(customerSummary(desk.documents,desk.payments,id,"NGN")).toMatchObject({received:7000,invoiced:10000,outstanding:3000,days:null});
   expect(customerSummary(desk.documents,desk.payments,id,"USD").invoiced).toBe(0);
   await pay(invoice,3000);
   const settled=await read(scope);
   expect(customerSummary(settled.documents,settled.payments,id,"NGN").days).toBe(0);
   await send("archive",{id});
   await expect(send("editContact",{...edit,revision:4})).rejects.toThrow();
   await send("restore",{id});
   await expect(send("editContact",{...edit,revision:3})).rejects.toThrow();
   expect((await query("SELECT count(*) FROM audit_log WHERE entity_id=$1 AND action='book_editContact'",[id])).rows[0].count).toBe("2");
 });
 it("imports only customers, rolls back the entire batch on invalid rows and deduplicates retry",async()=>{
   const rows=[{name:"North Import",kind:"supplier"},{name:"South Import",phone:"08000000000"}];
   const key=randomUUID();
   const id=await send("importCustomers",{rows},actor,key);
   expect(await send("importCustomers",{rows},actor,key)).toBe(id);
   await expect(send("importCustomers",{rows:[{name:"Must Roll Back"},{name:"north import"}]})).rejects.toThrow();
   await expect(send("importCustomers",{rows:[{name:"Must Roll Back"},{name:"Invalid",email:"bad"}]})).rejects.toThrow();
   const imported=(await read(scope)).contacts.filter(c=>c.name.endsWith(" Import"));
   expect(imported).toHaveLength(2);
   expect(imported.every(c=>c.kind==="customer")).toBe(true);
   expect((await read(scope)).contacts.some(c=>c.name==="Must Roll Back")).toBe(false);
   expect((await query("SELECT count(*) FROM audit_log WHERE action='book_customer_imported' AND actor=$1",[actor])).rows[0].count).toBe("2");
 });
 it("denies read-only members both contact corrections and imports",async()=>{
   const id=await contact("Read Only Contact");
   await query("UPDATE business_team_members SET role='finance_viewer' WHERE business_account_id=$1 AND user_id=$2",[company,member]);
   try{
     await expect(send("editContact",{kind:"customer",id,name:"Bad Edit",revision:1},member)).rejects.toThrow();
     await expect(send("importCustomers",{rows:[{name:"Bad Import"}]},member)).rejects.toThrow();
   }finally{
     await query("UPDATE business_team_members SET role='finance' WHERE business_account_id=$1 AND user_id=$2",[company,member]);
   }
 });
 it("revises a sent quotation once, withdraws its link and keeps the old prices",async()=>{
   const customer=await contact("Revisions"),sku=await item("Revisions");
   const id=await issue("quote",customer,sku,6500);
   await send("send",{id});
   const {token}=await command(scope,{action:"share",id},randomUUID()) as {token:string};
   const revision={id,expectedState:"sent",due,currency,contact:customer,lines:[{item:sku,quantity:1,price:9900}]};
   await expect(send("reviseQuote",{...revision,lines:[]})).rejects.toThrow();
   expect((await respond(token,"view")).total).toBe(6500);
   const attempts=await Promise.allSettled([send("reviseQuote",revision),send("reviseQuote",revision)]);
   expect(attempts.filter(r=>r.status==="fulfilled")).toHaveLength(1);
   await expect(respond(token,"accept")).rejects.toThrow();
   const docs=(await read(scope)).documents;
   expect(docs.find(d=>d.id===id)).toMatchObject({total:6500,state:"superseded",shared:false});
   const fresh=docs.find(d=>d.source===id)!;
   expect(fresh).toMatchObject({total:9900,state:"draft",shared:false,kind:"quote"});
   expect(fresh.number).not.toBe(docs.find(d=>d.id===id)?.number);
   await send("send",{id:fresh.id});await send("accept",{id:fresh.id});
   await expect(send("reviseQuote",{...revision,id:fresh.id,expectedState:"accepted"})).rejects.toThrow();
   await expect(send("convert",{id,due})).rejects.toThrow();
   const invoice=await send("convert",{id:fresh.id,due});
   expect((await read(scope)).documents.find(d=>d.id===invoice)?.total).toBe(9900);
 });
 it("allows either a buyer decision or a replacement offer, never both",async()=>{
   const customer=await contact("Quote race"),sku=await item("RaceItem");
   const id=await issue("quote",customer,sku,5000);
   await send("send",{id});
   const {token}=await command(scope,{action:"share",id},randomUUID()) as {token:string};
   const decisions=await Promise.allSettled([respond(token,"accept"),send("reviseQuote",{
     id,expectedState:"sent",due,currency,contact:customer,lines:[{item:sku,quantity:1,price:8000}]
   })]);
   expect(decisions.filter(r=>r.status==="fulfilled")).toHaveLength(1);
   const docs=(await read(scope)).documents;
   const accepted=docs.find(d=>d.id===id)?.state==="accepted";
   expect(docs.filter(d=>d.source===id)).toHaveLength(accepted?0:1);
 });
 it("finishes a bounded schedule once and preserves a retriable cycle after invalid input",async()=>{
   const id=await issue("invoice",await contact("Annual"),await item("Hosting"),7500);
   const cycle=new Date().toISOString().slice(0,10);
   await expect(send("schedule",{id,first:cycle,frequency:"custom",days:0})).rejects.toThrow();
   await expect(send("schedule",{id,first:cycle,end:"2001-01-01"})).rejects.toThrow();
   await send("schedule",{id,first:cycle,end:cycle,frequency:"yearly"});
   await expect(send("generate",{id,cycle,due:"2001-01-01"})).rejects.toThrow();
   const key=randomUUID();
   const generated=await send("generate",{id,cycle,due},actor,key);
   expect(await send("generate",{id,cycle,due},actor,key)).toBe(generated);
   const desk=await read(scope);
   expect(desk.documents.find(x=>x.id===id)).toMatchObject({repeat_state:"completed",next_issue:null,repeat_frequency:"yearly"});
   expect(desk.documents.filter(x=>x.series===id)).toHaveLength(1);
   await expect(send("generate",{id,cycle,due})).rejects.toThrow();
   await expect(send("schedule",{id,first:cycle})).rejects.toThrow();
   await expect(send("schedule",{id:generated,first:cycle})).rejects.toThrow();
 });
 it("allows cancellation but no new invoice after archiving a recurring customer",async()=>{
   const c=await contact("Weekly customer"),id=await issue("invoice",c,await item("Managed service"),1000);
   const cycle=new Date().toISOString().slice(0,10);
   await send("schedule",{id,first:cycle,frequency:"custom",days:14});
   await send("generate",{id,cycle,due});
   const next=new Date(Date.parse(cycle)+14*86400000).toISOString().slice(0,10);
   expect((await read(scope)).documents.find(x=>x.id===id)?.next_issue).toBe(next);
   await expect(send("archive",{id:c})).rejects.toThrow("Settle open");
   for(const invoice of (await read(scope)).documents.filter(d=>d.contact===c&&d.kind==="invoice"))await pay(invoice.id,invoice.total);
   await send("archive",{id:c});
   await expect(send("generate",{id,cycle:next,due})).rejects.toThrow("archived");
   await send("pause",{id});await expect(send("resume",{id})).rejects.toThrow("archived");
   await send("stop",{id});
 });
 it("retains one reason per blocked due cycle and safely reissues after recovery",async()=>{
   const customer=await contact("Recover schedule"),id=await issue("invoice",customer,await item("Retainer"),71000);
   const cycle=today(),key=randomUUID(),invalid={id,cycle,due:"2027-02-30"};
   await send("schedule",{id,first:cycle,end:cycle});
   await expect(send("generate",{...invalid,cycle:"2020-01-01"})).rejects.toThrow();
   expect((await read(scope)).generationFailures.filter(x=>x.series===id)).toEqual([]);
   for(let retry=0;retry<2;retry++)await expect(send("generate",invalid,actor,key)).rejects.toThrow("valid due date");
   await send("dispute",{id});await expect(send("generate",{id,cycle,due})).rejects.toThrow("dispute");
   await send("resolve",{id});
   await pay(id,71000);
   await send("archive",{id:customer});await expect(send("generate",{id,cycle,due})).rejects.toThrow("archived");
   await send("restore",{id:customer});
   const before=await read(scope);
   expect(before.generationFailures.filter(x=>x.series===id).map(x=>x.reason).sort()).toEqual(["archived","dispute","invalid_due"]);
   expect(before.documents.filter(x=>x.series===id)).toHaveLength(0);
   expect(before.documents.find(x=>x.id===id)?.next_issue).toBe(cycle);
   expect((await read({actor,company:other})).generationFailures).toEqual([]);
   const generated=await send("generate",{id,cycle,due});
   const desk=await read(scope);
   expect(desk.documents.filter(x=>x.series===id)).toMatchObject([{id:generated,cycle,total:71000}]);
   expect(desk.generationFailures.filter(x=>x.series===id)).toHaveLength(3);
   expect((await query("SELECT id FROM audit_log WHERE entity_id=$1 AND action='book_generate_blocked'",[id])).rowCount).toBe(3);
   await expect(query("DELETE FROM business_books.generation_failures WHERE company=$1 AND series=$2",[company,id])).rejects.toThrow();
 });
 it("blocks generation from stale customer details and permits cancellation",async()=>{
   const customer=await contact("Scheduled buyer"),id=await issue("invoice",customer,await item("Subscription design"),8700);
   const cycle=today();
   await send("schedule",{id,first:cycle});
   await send("editContact",{id:customer,kind:"customer",revision:1,name:"Scheduled buyer",email:"changed@example.invalid"});
   await expect(send("generate",{id,cycle,due})).rejects.toThrow("details have changed");
   const desk=await read(scope);
   expect(desk.generationFailures.filter(x=>x.series===id)).toMatchObject([{cycle,reason:"contact_changed"}]);
   expect(desk.documents.filter(x=>x.series===id)).toEqual([]);
   await send("stop",{id});
 });
 it("issues one 70/30 invoice pair, supports independent payments and keeps the quote out of revenue",async()=>{
   const customer=await contact("Staged service"),sku=await item("StagedDesign");
   const id=await issue("quote",customer,sku,100000000,{depositRate:7000,commission:500,project:"Stages"});
   await send("send",{id});await send("accept",{id});
   const request={id,due:"2098-01-01",finalDue:due},key=randomUUID();
   await expect(send("splitQuote",{...request,finalDue:request.due})).rejects.toThrow();
   const pair=await Promise.all([send("splitQuote",request,actor,key),send("splitQuote",request,actor,key)]);
   expect(pair[0]).toBe(pair[1]);
   await expect(send("convert",{id,due})).rejects.toThrow();
   await expect(send("splitQuote",request)).rejects.toThrow();
   const desk=await read(scope),children=desk.documents.filter(x=>x.source===id);
   expect(children).toHaveLength(2);
   const deposit=children.find(x=>x.body.stage==="deposit")!,balance=children.find(x=>x.body.stage==="balance")!;
   expect(deposit).toMatchObject({id:pair[0],total:70000000,paid:0,due:request.due});
   expect(balance).toMatchObject({total:30000000,paid:0,due});
   expect(report(desk,currency,"Stages")).toMatchObject({invoiced:100000000,received:0});
   await expect(send("schedule",{id:deposit.id,first:due})).rejects.toThrow();
   await pay(deposit.id,deposit.total);
   expect(report(await read(scope),currency,"Stages").receivable).toBe(30000000);
   const last=await pay(balance.id,balance.total);
   for(const child of children)await send("deliver",{id:child.id});
   expect(report(await read(scope),currency,"Stages")).toMatchObject({received:100000000,receivable:0,commission:5000000});
   await send("reverse",{id:last,reason:"Synthetic return"});
   expect(report(await read(scope),currency,"Stages")).toMatchObject({received:70000000,receivable:30000000,commission:3500000});
   expect((await query("SELECT count(*) FROM audit_log WHERE entity_id=$1 AND action='book_invoice_pair'",[id])).rows[0].count).toBe("1");
 });
 it("never duplicates service revenue across single and staged conversion, or splits stock quantities",async()=>{
   const c=await contact("Conversion race");
   for(const kind of ["stock","service"]){
     const id=await issue("quote",c,await item("Race-"+kind,kind),8000,{depositFixed:3500});
     await send("send",{id});await send("accept",{id});
     const split=()=>send("splitQuote",{id,due:"2098-01-01",finalDue:due});
     if(kind==="stock"){await expect(split()).rejects.toThrow("service");continue;}
     const outcomes=await Promise.allSettled([split(),send("convert",{id,due})]);
     expect(outcomes.filter(r=>r.status==="fulfilled")).toHaveLength(1);
     const invoices=(await read(scope)).documents.filter(d=>d.source===id);
     expect(invoices.reduce((s,x)=>s+x.total,0)).toBe(8000);
   }
 });
 const plan=[{amount:70000000,label:"Deposit",due:"2098-01-01"},
   {amount:20000000,label:"Client review",due:"2098-04-01"},{amount:10000000,label:"Final files",due}];
 it("converts once into independently payable milestones with private links, receipts and a single audit trail",async()=>{
   const customer=await contact("Milestone Studio"),sku=await item("Illustrations");
   const id=await issue("quote",customer,sku,100000000,{depositRate:7000,commission:500,project:"Mural",agent:"Internal staff"});
   await send("send",{id});await send("accept",{id});
   const key=randomUUID(),before=(await read(scope)).documents.find(x=>x.id===id)!;
   const attempts=await Promise.all([send("issueMilestones",{id,plan},actor,key),send("issueMilestones",{id,plan},actor,key)]);
   expect(attempts[0]).toBe(attempts[1]);
   await expect(send("issueMilestones",{id,plan})).rejects.toThrow();
   await expect(send("convert",{id,due})).rejects.toThrow();
   await expect(send("splitQuote",{id,due:plan[0].due,finalDue:due})).rejects.toThrow();
   const desk=await read(scope);
   expect(desk.documents.find(d=>d.id===id)).toMatchObject({state:"converted",body:before.body});
   const children=desk.documents.filter(d=>d.source===id).sort((a,b)=>a.due.localeCompare(b.due));
   expect(children).toHaveLength(3);
   expect(children[0].id).toBe(attempts[0]);
   for(const [i,d] of children.entries()){
     expect(d).toMatchObject({total:plan[i].amount,paid:0,due:plan[i].due,body:{quotation:before.number,
       milestone:{position:i+1,count:3,label:plan[i].label}}});
     await expect(send("schedule",{id:d.id,first:due})).rejects.toThrow();
     await send("deliver",{id:d.id});
   }
   const {token}=await command(scope,{action:"requestInvoice",id:children[1].id,validDays:30},randomUUID());
   await pay(children[0].id,children[0].total);
   const receipt=await pay(children[1].id,12000000);
   const guest=await reviewInvoice(token,"view",null);
   expect(guest).toMatchObject({milestone:{position:2,count:3,label:"Client review",quotation:before.number},
      total:20000000,balance:8000000,receipts:[{amount:12000000,balance_after:8000000}]});
   for(const privateText of ["Internal staff",children[0].number,children[2].number,"Final files"])
     expect(JSON.stringify(guest)).not.toContain(privateText);
   expect(report(await read(scope),currency,"Mural")).toMatchObject({invoiced:100000000,received:82000000,commission:4100000});
   await send("reverse",{id:receipt,reason:"Wrong payment reference"});
   expect(report(await read(scope),currency,"Mural")).toMatchObject({receivable:30000000,commission:3500000});
   const audit=await query("SELECT detail FROM audit_log WHERE entity_id=$1 AND action='book_invoice_milestones'",[id]);
   expect(audit.rows.map(r=>r.detail.invoices)).toEqual([children.map(d=>d.id)]);
   expect((await query("SELECT id FROM transactions WHERE user_id=$1",[actor])).rowCount).toBe(0);
 });
 it("rejects invalid plans, workspace mismatches, stock and archived buyers before issuing any invoice",async()=>{
   const customer=await contact("Milestone controls");
   const id=await issue("quote",customer,await item("Prototype"),100000000,{depositRate:7000});
   await expect(send("issueMilestones",{id,plan})).rejects.toThrow();
   await send("send",{id});await send("accept",{id});
   await expect(command({company:other,actor},{action:"issueMilestones",id,plan},randomUUID())).rejects.toThrow();
   for(const invalid of [null,[],[plan[0]],plan.slice(0,2),[plan[0],plan[1],plan[1]],
     [{...plan[0],amount:60000000},{...plan[1],amount:30000000},plan[2]]]){
     await expect(send("issueMilestones",{id,plan:invalid})).rejects.toThrow();
   }
   const stock=await issue("quote",customer,await item("Physical stock","stock"),100000000);
   await send("send",{id:stock});await send("accept",{id:stock});
   await expect(send("issueMilestones",{id:stock,plan})).rejects.toThrow("service");
   await send("archive",{id:customer});
   for(const action of ["issueMilestones","convert","splitQuote"])
     await expect(send(action,{id,plan,due:plan[0].due,finalDue:due})).rejects.toThrow("archived");
   const desk=await read(scope);
   expect(desk.documents.filter(x=>[id,stock].includes(x.source))).toHaveLength(0);
   expect(desk.documents.find(x=>x.id===id)?.state).toBe("accepted");
 });
 it("serialises simultaneous full, deposit and milestone conversion requests",async()=>{
   const id=await issue("quote",await contact("Race for stages"),await item("Architecture"),100000000,{depositRate:7000});
   await send("send",{id});await send("accept",{id});
   const attempts=await Promise.allSettled([send("issueMilestones",{id,plan}),send("splitQuote",{id,due:plan[0].due,finalDue:due}),send("convert",{id,due})]);
   expect(attempts.filter(x=>x.status==="fulfilled")).toHaveLength(1);
   const children=(await read(scope)).documents.filter(x=>x.source===id);
   expect(children.reduce((sum,x)=>sum+x.total,0)).toBe(100000000);
 });
 it("preserves order details and owner footer while withholding private fields on both review links",async()=>{
   const prefs={prefix:"INV",template:"Modern",accent:"Indigo",approval:"Independent",footer:"Studio support"};
   await expect(send("settings",prefs,member)).rejects.toThrow("role");
   await expect(send("settings",{...prefs,footer:"x".repeat(181)})).rejects.toThrow();
   await send("settings",prefs);
   const customer=await contact("Hidden buyer"),sku=await item("Packaging");
   const fields={customerOrder:"PO-0042",deliveryTerms:"Deliver in Lagos",paymentTerms:"Within a week"};
   const line={item:sku,quantity:1,price:25000,description:"Packaging artwork, two revisions"};
   const body={...fields,lines:[line],notes:"Hidden print note",reference:"Internal reference",agent:"Private team",
     footer:"Untrusted override",milestone:{label:"Injected"}};
   for(const invalid of [{customerOrder:"a".repeat(81)},{paymentTerms:"a".repeat(301)},{deliveryTerms:12},
     {lines:[{...line,description:"d".repeat(301)}]}])
     await expect(issue("quote",customer,sku,25000,{...body,...invalid})).rejects.toThrow();
   const id=await issue("quote",customer,sku,25000,body);
   await send("settings",{...prefs,footer:"New footer"});
   await send("send",{id});
   const {token}=await command(scope,{action:"share",id},randomUUID());
   const offer=await respond(token,"accept");
   const invoice=await send("convert",{id,due});
   const request=await command(scope,{action:"requestInvoice",id:invoice,validDays:15},randomUUID());
   const guest=await reviewInvoice(request.token,"view",null);
   for(const view of [offer,guest]){
     expect(view).toMatchObject({...fields,footer:prefs.footer,lines:[{description:line.description}]});
     expect(JSON.stringify(view)).not.toMatch(/Hidden|Internal|Private team|Untrusted|Injected|New footer/);
     expect(JSON.stringify(view)).not.toContain(sku);
   }
   expect((await read(scope)).documents.find(d=>d.id===invoice)?.body).toMatchObject({...fields,quotation:offer.number,footer:prefs.footer});
   await send("settings",{...prefs,template:"Classic",footer:""});
 });
 it("denies milestone writes to a viewer and reserves all twelve positions exactly once",async()=>{
   const id=await issue("quote",await contact("Monthly brief"),await item("Annual delivery"),1200);
   await send("send",{id});await send("accept",{id});
   const stages=Array.from({length:12},(_,i)=>({label:"Month "+(i+1),amount:100,due:"2098-"+String(i+1).padStart(2,"0")+"-01"}));
   await query("UPDATE business_team_members SET role='finance_viewer' WHERE business_account_id=$1 AND user_id=$2",[company,member]);
   try{await expect(send("issueMilestones",{id,plan:stages},member)).rejects.toThrow("role");}
   finally{await query("UPDATE business_team_members SET role='finance' WHERE business_account_id=$1 AND user_id=$2",[company,member]);}
   await send("issueMilestones",{id,plan:stages},member);
   const docs=(await read(scope)).documents.filter(x=>x.source===id);
   expect(docs).toHaveLength(12);
   expect(new Set(docs.map(d=>d.number)).size).toBe(12);
   expect(new Set(docs.map(d=>d.body.milestone?.position)).size).toBe(12);
   await expect(query(`INSERT INTO business_books.documents(company,kind,number,body,total,currency,author,contact,state,due,milestone_quote,milestone_position)
     SELECT company,kind,'EXTRA-01',body,total,currency,author,contact,state,due,milestone_quote,milestone_position
     FROM business_books.documents WHERE company=$1 AND milestone_quote=$2 AND milestone_position=2`,[company,id])).rejects.toMatchObject({code:"23505"});
 });
 it("applies a numbered credit once without changing the issued invoice, cash or earlier receipts",async()=>{
   const customer=await contact("Price correction"),id=await issue("invoice",customer,await item("Correction"),10000);
   const receipt=await pay(id,7000),before=await read(scope),key=randomUUID();
   const entry={id,amount:3000,reason:"Service adjustment"};
   await Promise.all([send("credit",entry,actor,key),send("credit",entry,actor,key)]);
   const data=await read(scope),notes=data.credits.filter(n=>n.document===id);
   expect(notes).toHaveLength(1);
   expect(data.documents.find(d=>d.id===id)).toMatchObject({paid:7000,total:10000,credited:3000,body:before.documents.find(d=>d.id===id)!.body});
   expect(data.payments.find(p=>p.id===receipt)?.balance_after).toBe(3000);
   expect(customerSummary(data.documents,data.payments,customer,currency)).toMatchObject({received:7000,credits:3000,outstanding:0});
   expect(report(data,currency).cash).toBe(report(before,currency).cash);
   await expect(pay(id,1)).rejects.toThrow();
   await expect(send("credit",entry)).rejects.toThrow();
   await expect(query("DELETE FROM business_books.credit_notes WHERE company=$1 AND document=$2",[company,id])).rejects.toThrow();
   const reversal={id,note:notes[0].id,reason:"Correction withdrawn"};
   await send("reverseCredit",reversal);
   await expect(send("reverseCredit",reversal)).rejects.toThrow();
   await pay(id,3000);
   expect((await read(scope)).credits.filter(n=>n.document===id)).toHaveLength(2);
 });
 it("serialises competing credits and payments and denies disputed or unauthorised credits",async()=>{
   const id=await issue("invoice",await contact("Concurrency"),await item("Concurrency"),500);
   const entry={id,amount:400,reason:"Discount"};
   await send("dispute",{id});
   await expect(send("credit",entry)).rejects.toThrow();
   await send("resolve",{id});
   await query("UPDATE business_team_members SET role='finance_viewer' WHERE business_account_id=$1 AND user_id=$2",[company,member]);
   try{await expect(send("credit",entry,member)).rejects.toThrow();}
   finally{await query("UPDATE business_team_members SET role='finance' WHERE business_account_id=$1 AND user_id=$2",[company,member]);}
   const r=await Promise.allSettled([send("credit",entry),pay(id,400)]);
   expect(r.filter(x=>x.status==="fulfilled")).toHaveLength(1);
 });
 it("simulates an invoice deposit, final payment and reversal without changing the books",async()=>{
   const customer=await contact("Simulated buyer"),id=await issue("invoice",customer,await item("Simulated item"),100000000);
   const {token}=await command(scope,{action:"requestInvoice",id,validDays:2},randomUUID());
   const attempt={reference:randomUUID(),amount:70000000,reverses:null,expected:100000000};
   const charge=(cmd:object)=>reviewInvoice(token,"view",actor,cmd);
   await expect(reviewInvoice(token,"view",null,attempt)).rejects.toThrow();
   await expect(reviewInvoice(token,"view",other,attempt)).rejects.toThrow();
   const pair=await Promise.all([charge(attempt),charge(attempt)]);
   for(const result of pair){
     expect(result.simulation?.events).toHaveLength(1);
     expect(result.simulation?.balance).toBe(30000000);
   }
   await expect(charge({...attempt,amount:1})).rejects.toThrow();
   await expect(charge({...attempt,reference:randomUUID(),expected:30000000})).rejects.toThrow();
   const last=await charge({...attempt,reference:randomUUID(),amount:30000000,expected:30000000});
   expect(last.simulation?.balance).toBe(0);
   const undo={...attempt,reference:randomUUID(),expected:0,reverses:attempt.reference};
   expect((await charge(undo)).simulation?.balance).toBe(70000000);
   await expect(charge({...undo,reference:randomUUID(),expected:70000000})).rejects.toThrow();
   const guest=await reviewInvoice(token,"view",null);
   expect(guest.simulation).toBeUndefined();
   expect(guest).toMatchObject({balance:100000000,paid:0,receipts:[]});
   await command(scope,{action:"requestInvoice",id,validDays:1},randomUUID());
   await expect(charge(attempt)).rejects.toThrow();
 });
 it("runs card decline, partial approval and asynchronous transfer with no live posting",async()=>{
   const c=await contact("Adapter test"),id=await issue("invoice",c,await item("Adapter design"),10000);
   const {token}=await command(scope,{action:"requestInvoice",id,validDays:7},randomUUID());
   const run=async (input:object)=>(await reviewInvoice(token,"view",actor,input)).simulation!;
   const card={adapter:"card",reference:randomUUID(),scenario:"decline",amount:7000,reverses:null,expected:10000};
   await expect(run({...card,adapter:"live"})).rejects.toThrow();
   await expect(run({...card,cardNumber:"fixture"})).rejects.toThrow();
   await expect(run({...card,adapter:"transfer",scenario:"approve"})).rejects.toThrow();
   const declined=await run(card);
   expect(declined.balance).toBe(10000);expect(declined.events[0].outcome).toBe("failed");
   await expect(run({...card,scenario:"approve"})).rejects.toThrow();
   const accepted={...card,reference:randomUUID(),scenario:"approve"};
   const charged=await run(accepted);
   expect(charged.balance).toBe(3000);
   const transfer={adapter:"transfer",reference:randomUUID(),amount:3000,reverses:null,expected:3000};
   const pair=await Promise.all([run(transfer),run(transfer)]);
   expect(pair[1].events).toHaveLength(3);
   expect(pair[0].pending?.reference).toBe(transfer.reference);
   expect((await reviewInvoice(token,"view",actor)).simulation?.pending?.amount).toBe(3000);
   await expect(run({...transfer,reference:randomUUID()})).rejects.toThrow();
   await expect(run({...transfer,reference:randomUUID(),resolves:transfer.reference,scenario:"receive",amount:1})).rejects.toThrow();
   const reject={...transfer,reference:randomUUID(),resolves:transfer.reference,scenario:"reject"};
   expect((await run(reject)).balance).toBe(3000);
   const retry={...transfer,reference:randomUUID()};
   await run(retry);
   const received={...retry,reference:randomUUID(),resolves:retry.reference,scenario:"receive"};
   const settled=await Promise.all([run(received),run(received)]);
   expect(settled[1].balance).toBe(0);
   expect(settled[1].pending).toBeUndefined();
   expect(settled[1].events.filter(x=>x.outcome==="confirmed")).toHaveLength(2);
   await expect(run({...received,reference:randomUUID(),expected:0})).rejects.toThrow();
   const reversal={adapter:"transfer",reference:randomUUID(),amount:3000,expected:0,reverses:received.reference};
   expect((await run(reversal)).balance).toBe(3000);
   const guest=await reviewInvoice(token,"view",null);
   expect(guest.simulation).toBeUndefined();
   expect(guest).toMatchObject({balance:10000,paid:0,receipts:[]});
   expect((await query("SELECT 1 FROM transactions WHERE user_id=$1",[actor])).rowCount).toBe(0);
 });
 it("prevents a pending transfer settling against a changed balance",async()=>{
   const id=await issue("invoice",await contact("Transfer conflict"),await item("Conflict test"),10000);
   const {token}=await command(scope,{action:"requestInvoice",id,validDays:1},randomUUID());
   const transfer={adapter:"transfer",reference:randomUUID(),amount:10000,reverses:null,expected:10000};
   await reviewInvoice(token,"view",actor,transfer);
   await pay(id,1000);
   const resolve={...transfer,resolves:transfer.reference,expected:9000,reference:randomUUID(),scenario:"receive"};
   await expect(reviewInvoice(token,"view",actor,resolve)).rejects.toThrow();
   const after=await reviewInvoice(token,"view",actor,{...resolve,scenario:"reject"});
   expect(after.simulation?.balance).toBe(9000);
   expect(after.simulation?.pending).toBeUndefined();
 });
 it("scopes guest access, rotates links, hides private fields and shows only unreversed receipts",async()=>{
   const customer=await contact("Link customer"),id=await issue("invoice",customer,await item("Link item"),900,{notes:"Private memo"});
   const request=()=>command(scope,{action:"requestInvoice",id,validDays:3},randomUUID());
   const first=await request(),second=await request();
   await expect(reviewInvoice(first.token,"view",null)).rejects.toThrow();
   await expect(reviewInvoice(second.token,"payment",null)).rejects.toThrow();
   await expect(respond(second.token,"view")).rejects.toThrow();
   await send("credit",{id,amount:200,reason:"Confidential reason"});
   const receipt=await pay(id,700);
   const view=await reviewInvoice(second.token,"view",null);
   expect(view).toMatchObject({total:900,credited:200,paid:700,balance:0,receipts:[{amount:700,balance_after:0}]});
   expect(JSON.stringify(view)).not.toMatch(/Private memo|Confidential reason|reference|agent|@|Link customer/);
   await send("reverse",{id:receipt,reason:"Returned"});
   expect(await reviewInvoice(second.token,"view",null)).toMatchObject({balance:700,receipts:[]});
   await send("dispute",{id});
   await expect(reviewInvoice(second.token,"view",null)).rejects.toThrow();
   await send("resolve",{id});
   await send("revokeInvoice",{id});
   await expect(reviewInvoice(second.token,"view",null)).rejects.toThrow();
   const third=await request();
   await query("UPDATE business_books.documents SET request_expires_at=now()-interval '1 day' WHERE company=$1 AND id=$2",[company,id]);
   await expect(reviewInvoice(third.token,"view",null)).rejects.toThrow();
   const fourth=await request();
   await pay(id,700);
   await send("archive",{id:customer});await send("restore",{id:customer});
   await expect(reviewInvoice(fourth.token,"view",null)).rejects.toThrow();
 });
 it("delivers one scheduled in-app reminder only after consent and rechecks eligibility at dispatch",async()=>{
   const saved=process.env.BUSINESS_BOOKS;
   process.env.BUSINESS_BOOKS="true";
   try{
     await query(`INSERT INTO personal_access(user_id,residence,intended_use,adult_confirmed,terms_version,privacy_version,marketing_opt_in,recovery_hash)
       VALUES($1,'NG','payments',true,'fixture','fixture',false,'fixture') ON CONFLICT DO NOTHING`,[member]);
     const customer=await send("contact",{name:"Opt in",email:member+"@example.invalid",kind:"customer"});
     const sku=await item("Subscription");
     const create=async()=>{
       const id=await issue("invoice",customer,sku,100,{due:today()});
       await send("reminders",{id,days:[-7,-3,0,3,7,14,30]});
       const {token}=await command(scope,{action:"requestInvoice",id,validDays:45},randomUUID());
       return {token,id};
     };
     const {token,id}=await create();
     await expect(send("reminders",{id,days:[-5]})).rejects.toThrow();
     await expect(reviewInvoice(token,"subscribe",actor)).rejects.toThrow();
     await expect(reviewInvoice(token,"subscribe",null)).rejects.toThrow();
     expect(await invoiceReminders()).toBe(0);
     await reviewInvoice(token,"subscribe",member);
     await reviewInvoice(token,"unsubscribe",member);
     expect(await invoiceReminders()).toBe(0);
     await reviewInvoice(token,"subscribe",member);
     await send("dispute",{id});
     expect(await invoiceReminders()).toBe(0);
     await send("resolve",{id});
     const runs=await Promise.all([invoiceReminders(),invoiceReminders()]);
     expect(runs[0]+runs[1]).toBe(1);
     expect(await invoiceReminders()).toBe(0);
     expect((await read(scope)).reminders.filter(x=>x.document===id).map(x=>x.outcome)).toEqual(["delivered","disputed","no consent"]);
     for(const stop of ["paid","credit","void","disable","rotate"]){
       const x=await create();
       await reviewInvoice(x.token,"subscribe",member);
       if(stop==="paid")await pay(x.id,100);
       if(stop==="credit")await send("credit",{id:x.id,amount:100,reason:"Service cancelled"});
       if(stop==="void")await send("void",{id:x.id});
       if(stop==="disable")await send("reminders",{id:x.id,days:[]});
       if(stop==="rotate")await send("requestInvoice",{id:x.id,validDays:30});
       expect(await invoiceReminders()).toBe(0);
     }
     expect((await query("SELECT 1 FROM notifications WHERE user_id=$1 AND title='Invoice reminder'",[member])).rowCount).toBe(1);
   }finally{if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;}
 });
 it("replaces a standalone invoice once, preserves the original and withdraws the old request",async()=>{
   const c=await contact("Invoice corrections"),sku=await item("Correctable");
   const id=await issue("invoice",c,sku,9100,{project:"Correction"});
   const {token}=await command(scope,{action:"requestInvoice",id,validDays:10},randomUUID());
   const original=(await read(scope)).documents.find(x=>x.id===id)!;
   const body={id,contact:c,due,currency,lines:[{item:sku,quantity:1,price:7100}],project:"Correction",reason:"Original price entered incorrectly"};
   await expect(send("replaceInvoice",{...body,reason:""})).rejects.toThrow();
   await expect(send("replaceInvoice",{...body,contact:await contact("Other correction")})).rejects.toThrow();
   const key=randomUUID();
   const ids=await Promise.all([send("replaceInvoice",body,actor,key),send("replaceInvoice",body,actor,key)]);
   expect(ids[0]).toBe(ids[1]);
   await expect(send("replaceInvoice",body)).rejects.toThrow();
   await expect(reviewInvoice(token,"view",null)).rejects.toThrow();
   const desk=await read(scope);
   expect(desk.documents.find(x=>x.id===id)).toMatchObject({body:original.body,total:9100,state:"replaced",shared:false});
   expect(desk.documents.find(x=>x.id===ids[0])).toMatchObject({state:"issued",replaces:id,total:7100,body:{replacementOf:original.number}});
   expect(report(desk,currency,"Correction")).toMatchObject({receivable:7100,invoiced:7100});
   await expect(pay(id,1)).rejects.toThrow();
   await pay(ids[0],100);
   await expect(send("replaceInvoice",{...body,id:ids[0]})).rejects.toThrow();
 });
 it("links a partial and full external refund without reopening debt or modifying historical receipts",async()=>{
   const c=await contact("Refund buyer"),id=await issue("invoice",c,await item("Returned work"),10000,{project:"Returned",commission:500});
   const {token}=await command(scope,{action:"requestInvoice",id,validDays:14},randomUUID());
   const payment=await pay(id,10000);
   await send("deliver",{id});
   const body={id,payment,amount:3000,reference:"RF-EXT-01",reason:"Internal refund reason",confirmed:true},key=randomUUID();
   await expect(send("refund",{...body,confirmed:false})).rejects.toThrow();
   await expect(send("refund",{...body,payment:randomUUID()})).rejects.toThrow();
   await send("dispute",{id});await expect(send("refund",body)).rejects.toThrow();await send("resolve",{id});
   await Promise.all([send("refund",body,actor,key),send("refund",body,actor,key)]);
   const desk=await read(scope),rows=desk.refunds.filter(x=>x.document===id);
   expect(rows).toHaveLength(1);
   expect(report(desk,currency,"Returned")).toMatchObject({cash:7000,netSales:7000,receivable:0,credits:3000,commission:350});
   expect(desk.payments.find(x=>x.id===payment)).toMatchObject({amount:10000,balance_after:0});
   const view=await reviewInvoice(token,"view",null);
   expect(view).toMatchObject({paid:7000,balance:0,refunds:[{amount:3000}]});
   expect(JSON.stringify(view)).not.toMatch(/RF-EXT|Internal refund/);
   await expect(send("refund",body)).rejects.toThrow();
   await expect(send("reverse",{id:payment,reason:"Duplicate"})).rejects.toThrow();
   await expect(send("reverseCredit",{id,note:rows[0].credit,reason:"Duplicate"})).rejects.toThrow();
   const race=await Promise.allSettled(["02","03"].map(n=>send("refund",{...body,amount:7000,reference:"RF-EXT-"+n})));
   expect(race.filter(x=>x.status==="fulfilled")).toHaveLength(1);
   expect(report(await read(scope),currency,"Returned")).toMatchObject({cash:0,netSales:0,commission:0,receivable:0});
   await expect(query("DELETE FROM business_books.refunds WHERE company=$1 AND document=$2",[company,id])).rejects.toThrow();
   expect((await query("SELECT 1 FROM transactions WHERE user_id=$1",[actor])).rowCount).toBe(0);
 });
 it("recovers only the latest missed reminder within three days after consent",async()=>{
   const saved=process.env.BUSINESS_BOOKS;process.env.BUSINESS_BOOKS="true";
   try{
     await query(`INSERT INTO personal_access(user_id,residence,intended_use,adult_confirmed,terms_version,privacy_version,marketing_opt_in,recovery_hash)
       VALUES($1,'NG','payments',true,'fixture','fixture',false,'fixture') ON CONFLICT DO NOTHING`,[member]);
     const c=await send("contact",{kind:"customer",name:"Reminder catch up",email:member+"@example.invalid"});
     const sku=await item("Reminder work");
     async function missed(age:number,consent:number,days:number[]){
       const id=await issue("invoice",c,sku,500);
       await send("reminders",{id,days});
       const {token}=await command(scope,{action:"requestInvoice",id,validDays:10},randomUUID());
       await reviewInvoice(token,"subscribe",member);
       await query(`UPDATE business_books.documents SET due=$3::date-$4::int,reminder_consent_at=now()-$5::int*interval '1 day'
         WHERE company=$1 AND id=$2`,[company,id,today(),age,consent]);
       return id;
     }
     const latest=await missed(5,6,[0,3]),boundary=await missed(3,5,[0]);
     await missed(4,7,[0]);await missed(1,0,[0]);await missed(0,9,[-3]);
     const disputed=await missed(1,7,[0]);await send("dispute",{id:disputed});
     const runs=await Promise.all([invoiceReminders(),invoiceReminders()]);
     expect(runs[0]+runs[1]).toBe(2);
     expect(await invoiceReminders()).toBe(0);
     const desk=await read(scope);
     expect(desk.reminders.filter(r=>r.document===latest)).toMatchObject([{outcome:"delivered",late_days:2,day_offset:3}]);
     expect(desk.reminders.filter(r=>r.document===boundary)).toMatchObject([{outcome:"delivered",late_days:3}]);
   }finally{if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;}
 });
 it("freezes owner branding and exposes only explicitly shared plain text on the buyer link",async()=>{
   const saved=process.env.PII_MASTER_KEY;
   process.env.PII_MASTER_KEY=Buffer.alloc(32,12).toString("base64");
   try{
     const settings={prefix:"INV",template:"Modern",accent:"Indigo",approval:"Independent",signer:"M. Tester",ink:"#201C49",
       logoPixels:Buffer.alloc(144*56*4,135).toString("base64")};
     await expect(send("settings",settings,member)).rejects.toThrow("role");
     await expect(send("settings",{...settings,ink:"#ffffff"})).rejects.toThrow("darker");
     await expect(send("settings",{...settings,logoPixels:"https://example.invalid/icon"})).rejects.toThrow();
     await send("settings",settings);
     const customer=await contact("Artwork client"),sku=await item("Digital artwork");
     const id=await issue("quote",customer,sku,440000);
     const attachment={id,label:"Deliverables",value:"Two final illustrations",shared:true,binary:false};
     const key=randomUUID();
     await Promise.all([send("addQuoteFile",attachment,actor,key),send("addQuoteFile",attachment,actor,key)]);
     const pdf={id,label:"Staff work order",value:Buffer.from("%PDF-1.4\nfixture\n%%EOF").toString("base64"),shared:false,binary:true};
     await expect(send("addQuoteFile",{...pdf,shared:true})).rejects.toThrow();
     await expect(send("addQuoteFile",{...pdf,value:"AAAA"})).rejects.toThrow();
     await expect(send("addQuoteFile",{...attachment,value:"x".repeat(32769)})).rejects.toThrow();
     await send("addQuoteFile",pdf);
     await send("addQuoteFile",{...attachment,label:"Withdraw this"});
     const desk=await read(scope),files=desk.quoteFiles.filter(f=>f.document===id);
     expect(files).toHaveLength(3);
     expect(JSON.stringify(files)).not.toContain(attachment.value);
     const digest=desk.documents.find(d=>d.id===id)!.body.logo!;
     expect(desk.logos[digest]).toMatch(/^iVBORw0KGgo/);
     const withdrawn=files.find(x=>x.label==="Withdraw this")!.id;
     await send("withdrawQuoteFile",{id,file:withdrawn});
     await expect(send("readQuoteFile",{id,file:withdrawn})).rejects.toThrow();
     const file=files.find(x=>x.label===pdf.label)!.id,readFile={action:"readQuoteFile",id,file};
     expect(await command(scope,readFile,randomUUID())).toMatchObject({content:pdf.value,mime:"application/pdf"});
     await expect(command({actor,company:other},readFile,randomUUID())).rejects.toThrow();
     await send("settings",{...settings,signer:"",ink:"",logoPixels:""});
     await send("send",{id});
     await expect(send("addQuoteFile",attachment)).rejects.toThrow("fixed");
     await expect(send("withdrawQuoteFile",{id,file})).rejects.toThrow("fixed");
     const {token}=await command(scope,{action:"share",id},randomUUID());
     const guest=await respond(token,"view");
     expect(guest).toMatchObject({ink:settings.ink,logo:desk.logos[digest],signer:settings.signer,
       files:[{label:attachment.label,content:attachment.value}]});
     expect(guest.files).toHaveLength(1);
     expect(JSON.stringify(guest)).not.toMatch(/Staff work order|Withdraw this/);
     const stored=await query("SELECT payload FROM business_books.quote_files WHERE company=$1 AND document=$2",[company,id]);
     expect(JSON.stringify(stored.rows)).not.toContain(attachment.value);
     await respond(token,"accept");
     await expect(respond(token,"view")).rejects.toThrow();
     const invoice=await send("convert",{id,due});
     const link=await command(scope,{action:"requestInvoice",id:invoice,validDays:10},randomUUID());
     expect(await reviewInvoice(link.token,"view",null)).toMatchObject({logo:guest.logo,signer:guest.signer});
     expect((await read(scope)).preferences.logo).toBe("");
   }finally{if(saved===undefined)delete process.env.PII_MASTER_KEY;else process.env.PII_MASTER_KEY=saved;}
 });
 it("assigns active local employees and links duplicate history without rewriting documents",async()=>{
   const employee=randomUUID();
   await query("INSERT INTO business_employees(id,business_account_id,full_name,phone,network,created_by) VALUES($1,$2,'Assigned','08030000987','mtn',$3)",[employee,company,actor]);
   const input={kind:"customer",name:"Primary account",assignedEmployee:employee};
   await expect(command({actor,company:other},{action:"contact",...input},randomUUID())).rejects.toThrow();
   const target=await send("contact",input),id=await contact("Duplicate account");
   const invoice=await issue("invoice",id,await item("Linked history"),2000,{project:"Studio"});
   await pay(invoice,500);
   const merge={target,id,revision:1,targetRevision:1};
   await expect(send("mergeCustomer",{...merge,revision:2})).rejects.toThrow();
   await send("mergeCustomer",merge);
   await expect(send("restore",{id})).rejects.toThrow();
   const data=await read(scope);
   expect(data.contacts.find(c=>c.id===target)).toMatchObject({assigned_employee:employee,revision:2});
   expect(data.contacts.find(c=>c.id===id)).toMatchObject({archived:true,merged_into:target});
   expect(data.documents.find(d=>d.id===invoice)?.contact).toBe(id);
   expect(customerSummary(data.documents,data.payments,target,currency,[id])).toMatchObject({outstanding:1500,projects:["Studio"],received:500});
   await query("UPDATE business_employees SET status='inactive' WHERE id=$1",[employee]);
   await expect(send("contact",{...input,name:"Inactive assignment"})).rejects.toThrow();
 });
 it("keeps tax identifiers and text attachments encrypted and out of shared workspace payloads",async()=>{
   const saved=process.env.PII_MASTER_KEY;
   process.env.PII_MASTER_KEY=Buffer.alloc(32,7).toString("base64");
   const id=await contact("Private profile");
   try{
     await customerRecord(scope,{action:"saveTax",id,revision:1,value:"TEST-12345678"});
     for(const value of ["","x".repeat(32769),"a\0b"])await expect(customerRecord(scope,{action:"addFile",id,revision:2,value})).rejects.toThrow();
     await expect(customerRecord(scope,{action:"addFile",id,revision:2,binary:true,value:Buffer.from("bad").toString("base64")})).rejects.toThrow();
     const payload={action:"addFile",id,revision:2,value:"Private fixture attachment"};
     await customerRecord(scope,payload);
     await expect(customerRecord(scope,payload)).rejects.toThrow();
     const data=await read(scope),file=data.attachments.find(f=>f.contact===id)!.id;
     expect(data.contacts.find(c=>c.id===id)?.tax_suffix).toBe("5678");
     const stored=(await query("SELECT tax_envelope,payload FROM business_books.contacts c JOIN business_books.customer_files f ON c.company=f.company AND c.id=f.contact WHERE c.company=$1 AND c.id=$2",[company,id])).rows;
     expect(JSON.stringify([stored,data])).not.toMatch(/TEST-12345678|Private fixture attachment/);
     const fetchFile={action:"readFile",id,file,revision:3};
     expect(await customerRecord(scope,fetchFile)).toEqual({content:payload.value});
     await expect(customerRecord({actor,company:other},fetchFile)).rejects.toThrow();
     await query("UPDATE business_team_members SET role='finance_viewer' WHERE business_account_id=$1 AND user_id=$2",[company,member]);
     const viewer=await read({actor:member,company});
     expect(viewer.attachments).toEqual([]);
     expect(viewer.contacts.find(c=>c.id===id)).not.toHaveProperty("tax_suffix");
     await expect(customerRecord({actor:member,company},fetchFile)).rejects.toThrow();
     await customerRecord(scope,{action:"clearTax",id,revision:3});
     expect((await read(scope)).contacts.find(c=>c.id===id)?.tax_suffix).toBeNull();
     const encoded=Buffer.from("%PDF-1.4\nSynthetic\n%%EOF").toString("base64");
     await customerRecord(scope,{action:"addFile",id,revision:4,binary:true,value:encoded});
     const binary=(await read(scope)).attachments.find(f=>f.contact===id&&f.mime==="application/pdf")!;
     expect(await customerRecord(scope,{action:"readFile",id,revision:5,file:binary.id})).toEqual({content:encoded,mime:"application/pdf"});
   }finally{
     await query("UPDATE business_team_members SET role='finance' WHERE business_account_id=$1 AND user_id=$2",[company,member]);
     if(saved===undefined)delete process.env.PII_MASTER_KEY;else process.env.PII_MASTER_KEY=saved;
   }
 });
 it("keeps invoice drafts off statements and prevents stale issue, cancellation and accidental collection",async()=>{
   const client=await contact("Draft client"),sku=await item("Draft work");
   const before=report(await read(scope),currency).invoiced;
   const id=await issue("saveDraft",client,sku,4000);
   expect(report(await read(scope),currency).invoiced).toBe(before);
   await expect(pay(id,1)).rejects.toThrow();
   await expect(send("requestInvoice",{id,validDays:3})).rejects.toThrow();
   const revision={id,revision:1};
   await issue("saveDraft",client,sku,5000,revision);
   await expect(issue("saveDraft",client,sku,6000,revision)).rejects.toThrow();
   await expect(send("issueDraft",revision)).rejects.toThrow();
   await expect(command({actor,company:other},{action:"issueDraft",id,revision:2},randomUUID())).rejects.toThrow();
   const tries=await Promise.allSettled([send("issueDraft",{id,revision:2}),send("issueDraft",{id,revision:2})]);
   expect(tries.filter(x=>x.status==="fulfilled")).toHaveLength(1);
   expect(report(await read(scope),currency).invoiced).toBe(before+5000);
   await send("markSent",{id});
   const {token}=await command(scope,{action:"requestInvoice",id,validDays:3},randomUUID());
   await reviewInvoice(token,"view",null);
   const d=(await read(scope)).documents.find(r=>r.id===id)!;
   expect(d.sent_at&&d.viewed_at).toBeTruthy();
   const cancellation={id,revision:2,reason:"Cancelled by customer",expectedState:"issued"};
   await expect(send("cancelInvoice",{...cancellation,expectedState:"draft"})).rejects.toThrow();
   await send("cancelInvoice",cancellation);
   await expect(reviewInvoice(token,"view",null)).rejects.toThrow();
   expect(report(await read(scope),currency).invoiced).toBe(before);
   await expect(pay(id,1)).rejects.toThrow();
 });
 it("imports 250 customers atomically and refuses larger batches",async()=>{
   const rows=Array.from({length:250},(_,i)=>({name:"Batch client "+i}));
   await send("importCustomers",{rows});
   expect((await read(scope)).contacts.filter(c=>c.name.startsWith("Batch client "))).toHaveLength(250);
   await expect(send("importCustomers",{rows:[...rows,{name:"Overflow"}]})).rejects.toThrow("250");
 });
 it("limits guest checkout to an explicit synthetic link and isolates payment history and test delivery",async()=>{
   const saved=process.env.BUSINESS_BOOKS;process.env.BUSINESS_BOOKS="true";
   try{
    const buyer=await send("contact",{name:"Guest example",kind:"customer",email:"guest@example.invalid",whatsapp:"000000"});
    const id=await issue("invoice",buyer,await item("Guest design"),100000000);
    const request={action:"requestInvoice",id,validDays:3,guest:true};
    const {token}=await command(scope,request,randomUUID());
    const base=token!.split(".")[0];
    const op={reference:randomUUID(),adapter:"card",scenario:"approve",amount:70000000,expected:100000000,reverses:null};
    await expect(reviewInvoice(base,"view",null,op)).rejects.toThrow();
    await expect(reviewInvoice(base+"."+"0".repeat(64),"view",null,op)).rejects.toThrow();
    const charge=()=>reviewInvoice(token,"view",null,op);
    await Promise.all([charge(),charge()]);
    expect((await charge()).simulation).toMatchObject({guest:true,balance:30000000,events:[{outcome:"confirmed"}]});
    expect((await reviewInvoice(base,"view",actor)).simulation?.events).toHaveLength(0);
    const transfer={adapter:"transfer",amount:30000000,expected:30000000,reverses:null,reference:randomUUID()};
    await reviewInvoice(token,"view",null,transfer);
    const decision={...transfer,resolves:transfer.reference,scenario:"receive",reference:randomUUID()};
    const settled=await reviewInvoice(token,"view",null,decision);
    expect(settled.simulation?.balance).toBe(0);expect(settled.paid).toBe(0);expect(settled.receipts).toEqual([]);
    const reversal={adapter:"transfer",reference:randomUUID(),amount:30000000,expected:0,reverses:decision.reference};
    for(const result of await Promise.all([1,2].map(()=>reviewInvoice(token,"view",null,reversal)))){
      expect(result.simulation?.balance).toBe(30000000);
      expect(result.paid).toBe(0);
      expect(result.receipts).toEqual([]);
    }
    await send("testDispatch",{id,channel:"email"});
    const receipt=await pay(id,100);
    await send("testDispatch",{id,payment:receipt,channel:"whatsapp"});
    expect((await read(scope)).dispatches?.filter(x=>x.document===id)).toHaveLength(2);
    await expect(send("testDispatch",{id,channel:"live"})).rejects.toThrow();
    process.env.BUSINESS_BOOKS="false";
    await expect(reviewInvoice(token,"view",null)).rejects.toThrow();
    await expect(command(scope,request,randomUUID())).rejects.toThrow();
    process.env.BUSINESS_BOOKS="true";
    await command(scope,{...request,guest:false},randomUUID());
    await expect(reviewInvoice(token,"view",null)).rejects.toThrow();
   }finally{if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;}
 });
 it("generates opted-in service cycles once in the lab, skipping paused, manual and blocked schedules",async()=>{
   const saved=process.env.BUSINESS_BOOKS;process.env.BUSINESS_BOOKS="true";
   try{
    const client=await contact("Recurring opt in"),sku=await item("Recurring course");
    const ids=await Promise.all([1,2,3,4].map(()=>issue("invoice",client,sku,500)));
    for(const [i,id] of ids.entries())await send("schedule",{id,first:today(),automatic:i!==1,dueDays:7});
    await send("pause",{id:ids[2]});await send("dispute",{id:ids[3]});
    process.env.BUSINESS_BOOKS="false";expect((await runAutomaticInvoices()).issued).toBe(0);
    process.env.BUSINESS_BOOKS="true";
    await Promise.all([runAutomaticInvoices(),runAutomaticInvoices()]);
    const state=await read(scope);
    const cycles=state.documents.filter(d=>d.series&&ids.includes(d.series));
    expect(cycles).toHaveLength(1);
    expect(cycles[0]).toMatchObject({series:ids[0],paid:0,due:new Date(Date.parse(today())+7*86400000).toISOString().slice(0,10)});
    expect(state.generationFailures.some(r=>r.series===ids[3]&&r.reason==="dispute")).toBe(true);
    await send("stop",{id:ids[2]});await send("stop",{id:ids[3]});
   }finally{if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;}
 });

 it("keeps linked invoice corrections separate and limits receipt-only access to settled invoices",async()=>{
   const q=await issue("quote",await contact("Correction example"),await item("Linked work"),10000,{customerOrder:"A01"});
   await send("send",{id:q});await send("accept",{id:q});
   const id=await send("convert",{id:q,due});
   const link={action:"requestInvoice",id,validDays:7,receiptOnly:true};
   await expect(command(scope,link,randomUUID())).rejects.toThrow();
   const p=await pay(id,10000);
   const data={id,revision:1,field:"customerOrder",value:"A02",reason:"Private transcription error"};
   await expect(send("correctDetails",{...data,field:"total"})).rejects.toThrow();
   await send("correctDetails",data);
   await expect(send("correctDetails",data)).rejects.toThrow();
   const {token}=await command(scope,link,randomUUID());
   const view=await reviewInvoice(token,"view",actor);
   expect(view).toMatchObject({customerOrder:"A01",receiptOnly:true,balance:0,corrections:[{value:"A02"}]});
   expect(view.simulation).toBeUndefined();
   expect(JSON.stringify(view)).not.toContain(data.reason);
   await expect(reviewInvoice(token,"view",actor,{})).rejects.toThrow();
   await send("reverse",{id:p,reason:"Correction check"});
   await expect(reviewInvoice(token,"view",actor)).rejects.toThrow();
   await pay(id,10000);
   await expect(reviewInvoice(token,"view",actor)).rejects.toThrow();
   const fresh=await command(scope,link,randomUUID());
   expect(await reviewInvoice(fresh.token,"view",null)).toMatchObject({receiptOnly:true,balance:0});
 });

 it("converts an accepted quotation exactly once across orders and invoices, never books an order as revenue",async()=>{
   const customer=await contact("Order conversion"),sku=await item("Order service");
   const quote=await issue("quote",customer,sku,15000);
   await send("send",{id:quote});await send("accept",{id:quote});
   const before=report(await read(scope),currency).invoiced;
   const results=await Promise.allSettled(["createOrder","convert","issueMilestones"].map(op=>
     send(op,{id:quote,due,plan:[{label:"A",amount:5000,due},{label:"B",amount:10000,due}]})));
   expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
   const desk=await read(scope),order=desk.documents.find(d=>d.source===quote&&d.kind==="order");
   expect(report(desk,currency).invoiced).toBe(order?before:before+15000);
   const draft=await issue("order",customer,sku,4000);
   const primary=await contact("Order primary");
   await expect(send("mergeCustomer",{id:customer,target:primary,revision:1,targetRevision:1})).rejects.toThrow("open sales orders");
   await expect(send("billOrder",{id:draft,due,expectedState:"draft"})).rejects.toThrow();
   await send("orderStage",{id:draft,expectedState:"draft",next:"confirmed"});
   await send("orderStage",{id:draft,expectedState:"confirmed",next:"cancelled",reason:"Customer cancelled"});
   await expect(send("billOrder",{id:draft,due,expectedState:"cancelled"})).rejects.toThrow();
 });
 it("tracks linked procurement, cumulative costing, partial delivery, returns and settlement without double counting",async()=>{
   const c=await contact("Hotel order"),vendor=await contact("Order mill","supplier"),sku=await item("Order linen","stock");
   const lines=[{item:sku,quantity:3,price:10000}];
   const q=await issue("quote",c,sku,10000,{lines,depositRate:7000,project:"Hospitality order"});
   await send("send",{id:q});await send("accept",{id:q});
   const order=await send("createOrder",{id:q,due});
   const stage=(expectedState:string,next:string)=>send("orderStage",{id:order,expectedState,next});
   const inv=await send("billOrder",{id:order,due,expectedState:"confirmed"});
   await expect(send("billOrder",{id:order,due,expectedState:"confirmed"})).rejects.toThrow();
   await expect(send("void",{id:inv})).rejects.toThrow();
   await pay(inv,21000);
   const po=await issue("purchase",vendor,sku,5000,{orderId:order,lines:[{item:sku,quantity:3,price:5000,discount:1}]});
   await send("approve",{id:po},member);
   await expect(issue("purchase",vendor,sku,5000,{orderId:order})).rejects.toThrow("exceed");
   await stage("procurement","processing");
   await expect(stage("processing","ready")).rejects.toThrow();
   const move=(id:string,kind:string,quantity:number,expected:number,reference:string)=>send("fulfil",{id,kind,item:sku,quantity,expected,reference});
   await move(po,"receipt",1,0,"GR1");
   await expect(move(po,"receipt",1,0,"GR2")).rejects.toThrow();
   await expect(send("receive",{id:po})).rejects.toThrow();
   await expect(send("bill",{id:po,due})).rejects.toThrow();
   await move(po,"receipt",2,1,"GR2");
   const bill={id:po,due,supplierTotal:14999,supplierReference:"PO-A1"};
   await expect(send("bill",{...bill,supplierTotal:15000})).rejects.toThrow();
   const supplierBill=await send("bill",bill);
   await send("approve",{id:supplierBill},member);
   await stage("processing","ready");
   await expect(move(inv,"dispatch",1,0,"DN1")).rejects.toThrow();
   await send("reserve",{id:inv});
   await expect(send("deliver",{id:inv})).rejects.toThrow();
   const results=await Promise.allSettled([move(inv,"dispatch",1,0,"DN1"),move(inv,"dispatch",1,0,"DN2")]);
   expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
   const partial=await read(scope);
   expect(report(partial,currency,"Hospitality order").netSales).toBe(10000);
   expect(partial.items.find(i=>i.id===sku)).toMatchObject({quantity:2,reserved:2});
   await expect(move(inv,"dispatch",3,1,"DN3")).rejects.toThrow();
   await expect(send("release",{id:inv})).rejects.toThrow();
   await move(inv,"dispatch",2,1,"DN4");
   await expect(stage("ready","completed")).rejects.toThrow();
   await pay(inv,9000);
   await stage("ready","completed");
   const desk=await read(scope);
   expect(desk.items.find(i=>i.id===sku)).toMatchObject({quantity:0,reserved:0,valuation:0});
   expect(report(desk,currency,"Hospitality order")).toMatchObject({invoiced:30000,received:30000,stockCost:14999,gross:15001});
   await move(inv,"customer_return",1,0,"RET1");
   await expect(move(inv,"customer_return",3,1,"RET2")).rejects.toThrow();
   await move(inv,"customer_return",2,1,"RET3");
   const returned=await read(scope);
   expect(returned.items.find(i=>i.id===sku)).toMatchObject({quantity:3,valuation:14999});
   expect(returned.documents.find(d=>d.id===order)?.state).toBe("returned");
   expect(returned.documents.find(d=>d.id===inv)?.paid).toBe(30000);
   await move(po,"supplier_return",3,0,"SRET1");
   await expect(pay(supplierBill,14999)).rejects.toThrow("supplier return");
   expect((await read(scope)).items.find(i=>i.id===sku)).toMatchObject({quantity:0,valuation:0});
 });
 it("matches order profit to the project after approval and keeps internal sales attribution private",async()=>{
   const salespersonId=randomUUID(),customer=await contact("Order cost client"),sku=await item("Delivery consulting");
   const project="Delivery cost allocation",branch="Test depot";
   await query("INSERT INTO business_employees(id,business_account_id,full_name,phone,network,created_by) VALUES($1,$2,'Internal sales example','08039991112','mtn',$3)",[salespersonId,company,actor]);
   await expect(issue("quote",customer,sku,100000,{salespersonId:randomUUID()})).rejects.toThrow("active salesperson");
   const q=await issue("quote",customer,sku,100000,{salespersonId,agent:"Override",commission:500,project,branch});
   await send("send",{id:q});await send("accept",{id:q});
   const orderId=await send("createOrder",{id:q,due});
   const inv=await send("billOrder",{id:orderId,due,expectedState:"confirmed"});
   const link=await command(scope,{action:"requestInvoice",id:inv,validDays:7},randomUUID());
   const guest=await reviewInvoice(link.token,"view",null);
   expect(JSON.stringify(guest)).not.toContain(salespersonId);
   expect(JSON.stringify(guest)).not.toContain("Internal sales example");
   const data={orderId,name:"Test logistics",due,currency,amount:15000,category:"Delivery",reference:randomUUID(),branch:"Ignore",project:"Ignore"};
   await expect(send("expense",{...data,currency:"USD"})).rejects.toThrow();
   await expect(send("expense",{...data,category:"Capital"})).rejects.toThrow();
   await expect(send("expense",{...data,orderId:inv})).rejects.toThrow();
   const expense=await send("expense",data);
   await send("orderStage",{id:orderId,expectedState:"confirmed",next:"processing"});
   await send("orderStage",{id:orderId,expectedState:"processing",next:"ready"});
   await send("fulfil",{id:inv,kind:"dispatch",item:sku,expected:0,quantity:1,reference:"COST-01"});
   await pay(inv,100000);
   const before=await read(scope);
   const order=before.documents.find(d=>d.id===orderId)!;
   expect(order.body).toMatchObject({salespersonId,agent:"Internal sales example"});
   expect(before.documents.find(d=>d.id===expense)).toMatchObject({project,branch,order_id:orderId});
   expect(orderResult(before,order)).toMatchObject({direct:0,gross:100000,earned:5000});
   await send("approve",{id:expense},member);
   const desk=await read(scope);
   expect(orderResult(desk,order)).toMatchObject({revenue:100000,direct:15000,gross:85000,earned:5000,contribution:80000});
   expect(report(desk,currency,project,branch)).toMatchObject({direct:15000,gross:85000,commission:5000,contribution:80000});
 });
 it("keeps catalog metadata scoped and blocks use of archived items",async()=>{
   const supplier=await contact("Preferred maker","supplier");
   const body={name:"Design package",sku:"ART-19",kind:"service",supplier,category:"Design",cost:9000,price:12000,currency,unit:"project"};
   await expect(command({actor,company:other},{...body,action:"item"},randomUUID())).rejects.toThrow();
   const id=await send("item",body);
   expect((await read(scope)).items.find(i=>i.id===id)?.details).toMatchObject({supplier,cost:9000});
   await send("archiveItem",{id});
   const c=await contact("Catalog customer");
   await expect(issue("invoice",c,id,12000)).rejects.toThrow();
   await send("restoreItem",{id});
   await issue("invoice",c,id,12000);
   await expect(send("archiveItem",{id})).rejects.toThrow();
 });

 it("conserves warehouse quantities, reservations and cost through counts, transfers and damage",async()=>{
   const id=await item("Branch linen","stock");
   const stock=async()=> (await read(scope)).items.find(x=>x.id===id)!;
   const change=async(kind:string,quantity:number,extra={})=>send("stockCheck",{id,kind,quantity,reference:randomUUID(),reason:"Physical check",version:(await stock()).stock_version,unitCost:2500,...extra});
   await change("opening",10);
   await expect(change("opening",2)).rejects.toThrow();
   await change("transfer",6,{destination:"Lekki"});
   expect(mainStock(await stock())).toBe(4);
   expect(await stock()).toMatchObject({quantity:10,valuation:25000,locations:{LEKKI:6}});
   const sale=await issue("invoice",await contact("Location client"),id,4000,{lines:[{item:id,quantity:5,price:4000}]});
   await expect(send("reserve",{id:sale})).rejects.toThrow();
   await change("transfer",2,{origin:"Lekki",destination:"main"});
   await send("reserve",{id:sale});
   await expect(change("damage",2)).rejects.toThrow();
   await expect(change("count",4)).rejects.toThrow();
   await change("damage",1);
   await change("count",3,{origin:"Lekki"});
   await expect(change("count",2,{version:0})).rejects.toThrow();
   await send("deliver",{id:sale});
   expect(await stock()).toMatchObject({quantity:3,valuation:7500,reserved:0});
   await expect(change("shortage",5)).rejects.toThrow();
   await change("policy",0,{enabled:true});await change("shortage",5);
   expect((await stock()).quantity).toBe(3);
 });
 it("resolves receipts against supplier credits or replacements and isolates independently approved test payouts",async()=>{
   const old=process.env.BUSINESS_BOOKS;process.env.BUSINESS_BOOKS="true";
   try{
    const vendor=await contact("Sample supplier","supplier"),sku=await item("Purchase pack","stock");
    const id=await issue("purchase",vendor,sku,5000,{saveOnly:true,matched:true,lines:[{item:sku,price:5000,quantity:4}]});
    await expect(send("approve",{id},member)).rejects.toThrow();
    await send("purchaseStage",{id,next:"submit",expectedState:"draft"});
    await send("approve",{id},member);
    await send("purchaseStage",{id,next:"sent",expectedState:"approved"});
    const move=(kind:string,quantity:number,expected:number)=>send("fulfil",{id,kind,quantity,expected,reference:randomUUID(),item:sku});
    await move("receipt",4,0);
    const bill=await send("bill",{id,due,supplierReference:"REF1",supplierTotal:20000});
    await send("approve",{id:bill},member);
    await move("supplier_return",1,0);
    const last=async()=> (await read(scope)).fulfilments!.find(m=>m.document===id&&m.kind==="supplier_return")!.request;
    const first=await last();
    await send("resolveReturn",{id,movement:first,resolution:"replacement",reference:"FIX1"});
    await expect(send("resolveReturn",{id,movement:first,resolution:"replacement",reference:"FIX2"})).rejects.toThrow();
    await move("supplier_return",1,1);
    const credit={id,movement:await last(),resolution:"credit",reference:"RET-02",amount:5000};
    await expect(send("resolveReturn",{...credit,amount:6000})).rejects.toThrow();
    await send("resolveReturn",credit);
    expect(supplierSummary(await read(scope),vendor,currency)).toMatchObject({open:15000,paid:0});
    await send("proposePayee",{id:vendor,kind:"supplier",label:"TEST-DEPOT"});
    const payee=(await read(scope)).operations!.payees.find(x=>x.subject===vendor)!.id;
    await expect(send("reviewPayee",{id:payee,approve:true})).rejects.toThrow();
    await send("reviewPayee",{id:payee,approve:true},member);
    const planInput={id:bill,due:today(),payee,amount:15000,method:"transfer"};
    await send("planPayment",planInput);
    await expect(send("planPayment",planInput)).rejects.toThrow();
    const plan=(await read(scope)).operations!.plans.find(x=>x.document===bill)!.id;
    const decide=(expectedState:string,step:string,user=actor)=>send("paymentDecision",{id:bill,plan,expectedState,step},user);
    await expect(decide("review","approved")).rejects.toThrow();
    await decide("review","approved",member);
    await decide("approved","pending");
    await expect(decide("approved","pending")).rejects.toThrow();
    await decide("pending","receive");
    await expect(decide("pending","receive")).rejects.toThrow();
    expect(supplierSummary(await read(scope),vendor,currency).open).toBe(15000);
    await pay(bill,15000);
    await send("purchaseStage",{id,next:"close",expectedState:"approved"});
    expect(supplierSummary(await read(scope),vendor,currency)).toMatchObject({active:0,open:0,paid:15000});
   }finally{if(old===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=old;}
 });
 it("carries a pre-bill return through rejection, rematching and reversal exactly once",async()=>{
   const vendor=await contact("Early return","supplier"),sku=await item("Before billing","stock");
   const id=await issue("purchase",vendor,sku,2000,{matched:true,lines:[{item:sku,price:2000,quantity:3}]});
   await send("approve",{id},member);
   await expect(send("receive",{id})).rejects.toThrow("line quantities");
   const move=(kind:string,quantity:number)=>send("fulfil",{id,item:sku,kind,quantity,expected:0,reference:randomUUID()});
   await move("receipt",3);
   await move("supplier_return",1);
   const movement=(await read(scope)).fulfilments!.find(x=>x.document===id&&x.kind==="supplier_return")!.request;
   const match=()=>send("bill",{id,due,supplierTotal:6000,supplierReference:"SUP-3"});
   await expect(match()).rejects.toThrow("review returns");
   await send("resolveReturn",{id,movement,resolution:"credit",amount:2000,reference:randomUUID()});
   const rejected=await match();
   await send("reject",{id:rejected},member);
   const bill=await match();
   await expect(match()).rejects.toThrow();
   await send("approve",{id:bill},member);
   await expect(pay(bill,6000)).rejects.toThrow();
   const receipt=await pay(bill,4000);
   await send("purchaseStage",{id,next:"close",expectedState:"approved"});
   await send("reverse",{id:receipt,reason:"Check supplier statement"});
   const desk=await read(scope);
   expect(desk.documents.find(x=>x.id===rejected)?.state).toBe("rejected");
   expect(supplierSummary(desk,vendor,currency)).toMatchObject({active:1,open:4000,paid:0});
 });
 it("reviews encrypted receipts, requires independent reimbursement review and protects claim history",async()=>{
   const old=process.env.PII_MASTER_KEY;process.env.PII_MASTER_KEY=Buffer.alloc(32,23).toString("base64");
   try{
    const employee=randomUUID(),requester=randomUUID();
    await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Preparer',2,'verified',$3)",[requester,requester+"@example.invalid",requester.slice(0,8)]);
    await query("INSERT INTO business_team_members(business_account_id,user_id,role,invited_by) VALUES($1,$2,'preparer',$3)",[company,requester,actor]);
    await query("INSERT INTO business_employees(id,business_account_id,full_name,phone,network,created_by) VALUES($1,$2,'Test staff','08050011111','mtn',$3)",[employee,company,actor]);
    const data={category:"Reimbursement",employee,amount:3000,currency,due,name:"Conference taxi",reference:randomUUID()};
    const id=await send("expense",data,requester);
    await expect(send("reviewClaim",{id},member)).rejects.toThrow("receipt");
    await expect(send("approve",{id})).rejects.toThrow();
    const value=Buffer.from("%PDF-1.4\nSynthetic receipt\n%%EOF").toString("base64");
    const input={action:"addEvidence",kind:"expense",id,expected:0,value};
    await expect(evidence(scope,{...input,value:"abc"})).rejects.toThrow();
    const f=await evidence({company,actor:requester},input);
    await expect(evidence(scope,input)).rejects.toThrow();
    const file={id,action:"readEvidence",kind:"expense",file:f.file};
    await expect(evidence({...scope,company:other},file)).rejects.toThrow();
    expect((await evidence(scope,file)).content).toBe(value);
    expect(JSON.stringify(await read(scope))).not.toContain(value);
    await send("reviewClaim",{id},member);
    await expect(evidence(scope,{...input,expected:1})).rejects.toThrow();
    await expect(send("approve",{id},member)).rejects.toThrow();
    await send("approve",{id});await pay(id,3000);
    expect((await read(scope)).documents.find(d=>d.id===id)).toMatchObject({state:"issued",paid:3000,claim_reviewer:member});
   }finally{if(old===undefined)delete process.env.PII_MASTER_KEY;else process.env.PII_MASTER_KEY=old;}
 });
 it("budgets by currency and month, rejects duplicate references and generates a reviewed monthly expense once",async()=>{
   const category="Workshop hire",month="2025-01-01";
   await send("budget",{category,month,currency,amount:4000});
   const reference=randomUUID(),originRef=randomUUID();
   const data={name:"Test venue",category,amount:5000,monthly:true,expenseDate:"2025-01-31",reference,originRef,currency,due};
   const id=await send("expense",data);
   await expect(send("expense",{...data,reference:originRef,originRef:""})).rejects.toThrow();
   await expect(send("expense",{...data,reference:randomUUID(),originRef:reference})).rejects.toThrow();
   expect(budgetSummary(await read(scope),"2025-01",currency).find(x=>x.category===category)).toMatchObject({approved:0,pending:5000});
   await send("approve",{id},member);
   const cycle="2025-02-28";
   const results=await Promise.allSettled([send("expenseCycle",{id,cycle}),send("expenseCycle",{id,cycle})]);
   expect(results.filter(x=>x.status==="fulfilled")).toHaveLength(1);
   const desk=await read(scope);
   expect(budgetSummary(desk,"2025-01",currency).find(x=>x.category===category)).toMatchObject({approved:5000,remaining:-1000});
   expect(budgetSummary(desk,"2025-01","USD")).toEqual([]);
   const next=desk.documents.find(d=>d.parent_expense===id)!;
   expect(next.state).toBe("pending");
   await expect(send("reject",{id:next.id},member)).rejects.toThrow();
   await send("reject",{id:next.id,reason:"Contract ended"},member);
   await send("expenseCycle",{id,cycle:"2025-03-31",stop:true});
   await expect(send("expenseCycle",{id,cycle:"2025-03-31"})).rejects.toThrow();
 });
 it("rechecks imported card settlements on approval and prevents another payment or reversal",async()=>{
   const card=randomUUID(),tx=randomUUID(),originRef=randomUUID();
   await query(`INSERT INTO business_cards(id,business_account_id,created_by,provider,provider_card_id,brand,last4,currency)
     VALUES($1,$2,$3,'synthetic',($1::uuid)::text,'test','0000','NGN')`,[card,company,actor]);
   await query(`INSERT INTO business_card_transactions(id,business_card_id,provider_ref,amount_minor,currency,status)
     VALUES($1,$2,$3,1500,'NGN','settled')`,[tx,card,originRef]);
   const data={category:"Delivery",name:"Card trip",reference:originRef,originRef,cardTransaction:tx,amount:1500,currency,due};
   await expect(send("expense",{...data,amount:2000})).rejects.toThrow();
   const id=await send("expense",data);
   await query("UPDATE business_card_transactions SET status='declined' WHERE id=$1",[tx]);
   await expect(send("approve",{id},member)).rejects.toThrow("settled");
   await query("UPDATE business_card_transactions SET status='settled' WHERE id=$1",[tx]);
   await send("approve",{id},member);
   const desk=await read(scope),records=desk.payments.filter(x=>x.document===id);
   expect(desk.documents.find(x=>x.id===id)).toMatchObject({state:"issued",paid:1500});
   expect(records).toHaveLength(1);
   expect(records[0]).toMatchObject({method:"Card",amount:1500,balance_after:0});
   await expect(pay(id,1)).rejects.toThrow();
   await expect(send("reverse",{id:records[0].id,reason:"No second debit"})).rejects.toThrow("original card");
   await expect(send("expense",{...data,reference:randomUUID()})).rejects.toThrow();
 });
 it("runs the non-stock hospitality workflow from a 70 percent deposit to the final receipt",async()=>{
   const prior=process.env.BUSINESS_BOOKS;process.env.BUSINESS_BOOKS="true";
   try{
    const project="Hotel non-stock supply",customer=await contact("Example hotel");
    const linen=await item("Made-to-order linen","order");
    const quote=await issue("quote",customer,linen,200000000,{project,depositRate:7000,commission:500});
    await send("send",{id:quote});await send("accept",{id:quote});
    const invoice=await send("convert",{id:quote,due});
    await pay(invoice,140000000);
    const vendor=await contact("Example mill","supplier");
    // Use the original standalone purchasing workflow for a pre-receipt proposal.
    // A line-matched order still requires all goods before bill approval.
    const purchase=await issue("purchase",vendor,linen,120000000,{project});
    await send("approve",{id:purchase},member);
    const bill=await send("bill",{id:purchase,due});
    await send("approve",{id:bill},member);
    await send("proposePayee",{id:vendor,kind:"supplier",label:"TEST-MILL"});
    const payee=(await read(scope)).operations!.payees.find(x=>x.subject===vendor)!.id;
    await send("reviewPayee",{id:payee,approve:true},member);
    await send("planPayment",{id:bill,payee,amount:120000000,due:today(),method:"wallet"});
    const plan=(await read(scope)).operations!.plans.find(x=>x.document===bill)!.id;
    await send("paymentDecision",{id:bill,plan,expectedState:"review",step:"approved"},member);
    await send("receive",{id:purchase});
    await send("paymentDecision",{id:bill,plan,expectedState:"approved",step:"approve"});
    const cost=await send("expense",{project,name:"Hotel delivery",amount:10000000,category:"Delivery",reference:randomUUID(),currency,due});
    await send("approve",{id:cost},member);
    await send("deliver",{id:invoice});
    const receipt=await pay(invoice,60000000);
    const desk=await read(scope);
    expect(desk.payments.find(x=>x.id===receipt)).toMatchObject({document:invoice,balance_after:0,amount:60000000});
    expect(desk.items.find(x=>x.id===linen)).toMatchObject({quantity:0,reserved:0,valuation:0});
    expect(desk.movements.some(m=>m.item===linen)).toBe(false);
    expect(report(desk,currency,project)).toMatchObject({invoiced:200000000,received:200000000,receivable:0,
      stockCost:0,billCost:120000000,direct:10000000,gross:70000000,commission:10000000,contribution:60000000});
    expect(supplierSummary(desk,vendor,currency)).toMatchObject({open:120000000,paid:0});
   }finally{if(prior===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=prior;}
 });
 it("persists only supported invoice layouts",async()=>{
   const buyer=await contact("Layout buyer"),sku=await item("Layout design");
   const id=await issue("invoice",buyer,sku,10000,{layout:"Executive"});
   expect((await read(scope)).documents.find(d=>d.id===id)?.body.layout).toBe("Executive");
   await expect(issue("invoice",buyer,sku,10000,{layout:"unknown"})).rejects.toThrow();
 });
 it("isolates units and notification preferences and requires independent investigation of a statement",async()=>{
   const saved=process.env.BUSINESS_BOOKS;process.env.BUSINESS_BOOKS="true";
   try{
     const rule={kind:"Branch",name:"Victoria Island"};
     await expect(send("saveUnit",rule,member)).rejects.toThrow("Owner");
     const id=await send("saveUnit",rule);
     await expect(send("saveUnit",{...rule,name:"victoria island"})).rejects.toThrow("exists");
     await expect(command({actor,company:other},{action:"saveUnit",id,version:1,archived:true},randomUUID())).rejects.toThrow();
     const view={branch:id,version:0,layout:"Grid",muted:["Sales","Expenses"]};
     await send("branchView",view);
     await expect(send("branchView",view)).rejects.toThrow("Refresh");
     expect((await read(scope)).operations!.oversight!.views).toMatchObject([{branch:id,layout:"Grid",muted:view.muted}]);
     expect((await read({actor:member,company})).operations!.oversight!.views).toEqual([]);
     const lagos=await send("saveUnit",{kind:"Branch",name:"Lagos office"});
     const muted=groups.filter(g=>g!=="Approvals");
     await send("branchView",{branch:lagos,version:0,layout:"Grid",muted});
     const preferences=(await read(scope)).operations!.oversight!.views!;
     expect(preferences.find(v=>v.branch===lagos)).toMatchObject({layout:"Grid",muted});
     expect(preferences.find(v=>v.branch===id)).toMatchObject({layout:"Grid",muted:view.muted});
     expect((await read({actor:member,company})).operations!.oversight!.views).toEqual([]);
     await send("saveUnit",{id,version:1,archived:true});
     await expect(send("branchView",{...view,version:1})).rejects.toThrow("active branch");
     await send("inbox",{revision:0,muted:["Sales"],seen:["item1"]});
     await expect(send("inbox",{revision:0,muted:[],seen:[]})).rejects.toThrow("Refresh");
     expect((await read({actor:member,company})).operations!.oversight!.inbox.seen).toEqual([]);
     const line={day:today(),amount:31000,currency,reference:"check-001",direction:"In"};
     const ref=await send("statementLine",line);
     await expect(send("statementLine",line)).rejects.toThrow("already");
     const review={id:ref,status:"Requires investigation",version:0,reason:"Missing receipt"};
     await expect(send("resolveException",review)).rejects.toThrow("Independent");
     await send("resolveException",review,member);
     await expect(send("resolveException",review,member)).rejects.toThrow("Refresh");
     await send("resolveException",{...review,status:"Resolved",version:1,reason:"Reviewed duplicate bank evidence"},member);
     expect((await read(scope)).operations!.oversight!.exceptions[0].status).toBe("Resolved");
   }finally{if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;}
 });
 it("keeps requested deposits out of cash, issues one receipt and updates only the selected balance",async()=>{
   const customer=await contact("Allocation preview"),sku=await item("ALLOC-PREVIEW"),project="Review 35 and 36";
   await issue("invoice",customer,sku,42000000,{project});
   const id=await issue("invoice",customer,sku,100000000,{project,depositRate:3000});
   const before=await read(scope);
   expect(report(before,currency,project)).toMatchObject({receivable:142000000,received:0});
   expect(before.documents.find(d=>d.id===id)?.body.deposit).toBe(30000000);
   expect(before.payments.filter(p=>p.document===id)).toHaveLength(0);
   const input={id,amount:70000000,method:"Cash",reference:"DEMO103"},key=randomUUID();
   await send("payment",input,actor,key);await send("payment",input,actor,key);
   const after=await read(scope);
   expect(report(after,currency,project)).toMatchObject({receivable:72000000,received:70000000});
   expect(after.payments.filter(p=>p.document===id)).toMatchObject([{balance_after:30000000}]);
 });
 it("releases only undelivered reservations without recognising cancelled units or creating cash",async()=>{
   const id=await item("EV-01","stock");
   const stock=async()=>(await read(scope)).items.find(x=>x.id===id)!;
   await send("stockCheck",{id,kind:"opening",quantity:44,reference:randomUUID(),reason:"Opening check",version:(await stock()).stock_version,unitCost:2500});
   const invoice=await send("invoice",{due,currency,contact:await contact("S-101"),lines:[{item:id,quantity:10,price:9500000}]});
   await send("reserve",{id:invoice});
   const amount=async()=>{const s=await read(scope);return recognised(s,s.documents.find(d=>d.id===invoice)!).beforeTax;};
   expect(await amount()).toBe(0);expect(await stock()).toMatchObject({quantity:44,reserved:10});
   const delivery={id:invoice,kind:"dispatch",item:id,expected:0,quantity:3,reference:"S-101-1"};
   await send("fulfil",delivery);
   expect(await stock()).toMatchObject({quantity:41,reserved:7});
   expect(await amount()).toBe(28500000);
   const stop={id:invoice,expected:3,reason:"Customer cancelled the balance"};
   await expect(send("cancelRemainder",{...stop,expected:1})).rejects.toThrow("changed");
   const back={...delivery,kind:"customer_return",reference:"RET-101",quantity:1};
   await expect(send("fulfil",back)).rejects.toThrow("Finish fulfilment");
   await send("cancelRemainder",stop);
   await expect(send("cancelRemainder",stop)).rejects.toThrow();
   await expect(send("fulfil",{...delivery,expected:3,reference:"S-101-2"})).rejects.toThrow("cancelled");
   expect(await stock()).toMatchObject({quantity:41,reserved:0});
   expect(await amount()).toBe(28500000);
   await expect(send("fulfil",{...back,quantity:4})).rejects.toThrow("remaining units");
   await send("fulfil",back);
   expect(await stock()).toMatchObject({quantity:42,reserved:0});
   await expect(send("fulfil",{...back,expected:1,quantity:3,reference:"RET-102"})).rejects.toThrow("remaining units");
   expect((await read(scope)).payments.filter(p=>p.document===invoice)).toHaveLength(0);
 });
 it("links reminders to one invoice, keeps read history private and blocks early archival",async()=>{
   const customer=await contact("Fọlà Hotels"),id=await issue("invoice",customer,await item("FOLA"),50000);
   const input={id,day:today(),subject:"Confirm invoice receipt"};
   const task=await send("followUp",input);
   await expect(send("followUp",input)).rejects.toThrow("already");
   const get=async()=> (await read(scope)).operations!.oversight!;
   const before=(await get()).inbox;
   await send("inbox",{revision:before.revision,muted:[],seen:before.seen});
   const event="task"+task;
   expect(alerts(await read(scope)).some(x=>x.id===event)).toBe(true);
   await send("inbox",{revision:(await get()).inbox.revision,muted:[],seen:[event]});
   await expect(send("archive",{id:customer})).rejects.toThrow("Settle");
   await pay(id,50000);
   await expect(send("archive",{id:customer})).rejects.toThrow("Settle");
   await send("completeFollowUp",{id,task});
   await send("archive",{id:customer});
   expect(alerts(await read(scope)).some(x=>x.id===event)).toBe(false);
   expect((await get()).history!.some(x=>x.event===event)).toBe(true);
   expect((await read({actor:member,company})).operations!.oversight!.history).toEqual([]);
 });
 it("requires each expense to be fully allocated once across active units",async()=>{
   for(const name of ["Operations","Marketing"])await send("saveUnit",{kind:"Department",name});
   const expense={name:"Team day",category:"Operating",amount:5000000,currency,due,reference:randomUUID()};
   const split=(n:number)=>[{name:"Operations",amount:3000000},{name:"Marketing",amount:n}];
   await expect(send("expense",{...expense,allocations:split(1500000)})).rejects.toThrow("full expense");
   await expect(send("expense",{...expense,allocations:split(2100000)})).rejects.toThrow("full expense");
   await expect(send("expense",{...expense,allocations:split(2000000).map(x=>({...x,name:"Operations"}))})).rejects.toThrow("once");
   const id=await send("saveExpenseDraft",{...expense,allocations:split(1500000)});
   const saved=await read(scope);
   expect(saved.documents.find(d=>d.id===id)).toMatchObject({state:"draft",draft_revision:1,body:{allocations:split(1500000)}});
   expect(saved.payments.some(p=>p.document===id)).toBe(false);
   await expect(send("expense",{...expense,id,revision:1,allocations:split(1500000)})).rejects.toThrow("full expense");
   await expect(send("expense",{...expense,id,revision:2,allocations:split(2000000)})).rejects.toThrow("draft changed");
   expect(await send("expense",{...expense,id,revision:1,allocations:split(2000000)})).toBe(id);
   expect((await read(scope)).documents.find(d=>d.id===id)).toMatchObject({state:"pending",draft_revision:2,body:{allocations:split(2000000)}});
   await expect(send("expense",{...expense,id,revision:1,allocations:split(2000000)})).rejects.toThrow("draft changed");
   const secondExpense={...expense,reference:randomUUID(),allocations:split(1500000)};
   const discarded=await send("saveExpenseDraft",secondExpense);
   await send("discardExpenseDraft",{id:discarded,revision:1});
   expect(await send("saveExpenseDraft",secondExpense)).not.toBe(discarded);
 });
 it("splits actual collections, reserves each share once and rechecks the paid amount before test payroll",async()=>{
   const saved=process.env.BUSINESS_BOOKS,prior=process.env.PII_MASTER_KEY;
   process.env.BUSINESS_BOOKS="true";process.env.PII_MASTER_KEY=Buffer.alloc(32,45).toString("base64");
   try{
    const employee=randomUUID(),ends="2025-03-31",starts="2025-03-01";
    await query("INSERT INTO business_employees(id,business_account_id,full_name,phone,network,created_by) VALUES($1,$2,'Test associate','08053399990','mtn',$3)",[employee,company,actor]);
    await send("employment",{id:employee,version:0,started:starts,email:"sales@example.invalid",title:"Sales",employment:"Contract",branch:"Studio"});
    await send("compensation",{id:employee,effective:starts,base:100000,allowances:0,currency,rate:500});
    await send("proposePayee",{id:employee,kind:"employee",label:"TEST-ASSOCIATE"});
    const ops=(await read(scope)).operations!;
    await send("reviewPayee",{id:ops.payees.find(x=>x.subject===employee)!.id,approve:true},member);
    const invoice=await issue("invoice",await contact("Commission client"),await item("FIVE-M"),500000000);
    await pay(invoice,350000000);
    const input={invoice,basis:"revenue",event:"collection",rate:500,due:ends,team:[{employee,share:10000}]};
    const id=await send("commissionRule",input);
    await expect(send("commissionRule",input)).rejects.toThrow("already");
    const approval={id,version:1,amount:17500000};
    await expect(send("commissionReview",approval)).rejects.toThrow("Independent");
    await send("commissionReview",approval,member);
    const rows=[{employee,compensation:ops.compensation.find(c=>c.employee===employee)!.id,method:"wallet",awards:[id]}];
    const draft={starts,ends,due:ends,frequency:"Monthly",currency,available:20000000,rows};
    const cycle=await send("payCycle",draft);
    await expect(send("payCycle",{...draft,starts:"2025-06-01",ends:"2025-06-30",due:"2025-06-30"})).rejects.toThrow("already reserved");
    await pay(invoice,10000000);
    await expect(send("cycleStep",{id:cycle,expectedState:"draft",next:"review"})).rejects.toThrow("Commission changed");
    await send("cycleStep",{id:cycle,expectedState:"draft",next:"cancelled",reason:"Collection changed"});
    await send("commissionReview",{id,version:2,amount:18000000,note:"Additional receipt"},member);
   }finally{if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;
    if(prior===undefined)delete process.env.PII_MASTER_KEY;else process.env.PII_MASTER_KEY=prior;}
 });
 it("settles 18 rows once, retries only a failure and reconciles the unknown transfer",async()=>{
   const saved=process.env.BUSINESS_BOOKS,prior=process.env.PII_MASTER_KEY;
   process.env.BUSINESS_BOOKS="true";process.env.PII_MASTER_KEY=Buffer.alloc(32,45).toString("base64");
   try{
    const supplier=await contact("Batch supplier","supplier");
    await send("proposePayee",{id:supplier,kind:"supplier",label:"TEST-BATCH"});
    const snapshot=async()=>(await read(scope)).operations!;
    await send("reviewPayee",{id:(await snapshot()).payees.find(x=>x.subject===supplier)!.id,approve:true},member);
    const csv=["beneficiary,reference,category,amount,method",...Array.from({length:20},(_,i)=>["TEST-BATCH","ROW-"+i,"Supplier",100+i,i===19?"transfer":i===18?"card":"wallet"].join(","))].join("\n");
    const payload={label:"Monthly suppliers",csv,currency,debit:219000+118+2500};
    await expect(send("submitBatch",{...payload,debit:219000})).rejects.toThrow("fees");
    const id=await send("submitBatch",payload);
    await expect(send("submitBatch",payload)).rejects.toThrow("already");
    await expect(send("batchReview",{id})).rejects.toThrow("Independent");
    await send("batchReview",{id},member);
    const list=async()=>(await snapshot()).people!.transfers.filter(x=>x.batch===id);
    const rows=(await list()).map(x=>({id:x.id,revision:0,scenario:x.method==="card"?"decline":x.method==="transfer"?"pending":"approve"}));
    const key=randomUUID();
    await send("batchRun",{id,rows},actor,key);
    await send("batchRun",{id,rows},actor,key);
    expect((await list()).map(x=>x.state)).toEqual([...Array(18).fill("confirmed"),"failed","pending"]);
    const step=(i:number,scenario:string)=>send("batchRun",{id,rows:[{id:rows[i].id,revision:1,scenario,reason:"Verified test result"}]});
    await expect(step(0,"approve")).rejects.toThrow();
    await expect(step(19,"pending")).rejects.toThrow();
    await step(18,"approve");await step(19,"receive");
    expect((await list()).filter(x=>x.state==="confirmed")).toHaveLength(20);
    expect((await snapshot()).people!.events.filter(e=>rows.some(x=>x.id===e.transfer))).toHaveLength(22);
    await expect(step(18,"approve")).rejects.toThrow();
    const approver=randomUUID();
    await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Reviewer',2,'verified',$3)",[approver,approver+"@example.invalid",approver.slice(0,8)]);
    await query("INSERT INTO business_team_members(business_account_id,user_id,role,invited_by) VALUES($1,$2,'approver',$3)",[company,approver,actor]);
    const dual=await send("submitBatch",{...payload,currency:"USD",csv:csv.replaceAll("ROW-","DUAL-")});
    const policy={threshold:100,currency:"USD",version:0,reason:"Second reviewer for USD"};
    await expect(send("limitRule",policy,member)).rejects.toThrow("Owner");
    await send("limitRule",policy);
    await send("batchReview",{id:dual},member);
    await expect(send("batchReview",{id:dual},member)).rejects.toThrow("Already");
    expect((await snapshot()).people!.batches.find(x=>x.id===dual)!.state).toBe("review");
    await send("batchReview",{id:dual},approver);
    const first=(await snapshot()).people!.transfers.find(x=>x.batch===dual)!;
    const run={id:dual,rows:[{id:first.id,revision:0,scenario:"approve"}]};
    await query("UPDATE business_team_members SET role='preparer' WHERE user_id=$1 AND business_account_id=$2",[approver,company]);
    await expect(send("batchRun",run)).rejects.toThrow("independent");
    await send("limitRule",{...policy,version:1,threshold:900000});
    await expect(send("batchRun",run)).rejects.toThrow("independent");
    await send("batchReview",{id:dual},member);
    await send("batchRun",run);
   }finally{if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;
    if(prior===undefined)delete process.env.PII_MASTER_KEY;else process.env.PII_MASTER_KEY=prior;}
 });
 it("rechecks effective pay, roster, scoped reviewer and a fresh January reference",async()=>{
   const saved=process.env.BUSINESS_BOOKS,prior=process.env.PII_MASTER_KEY;
   process.env.BUSINESS_BOOKS="true";process.env.PII_MASTER_KEY=Buffer.alloc(32,45).toString("base64");
   try{
    const employee=randomUUID(),starts="2025-12-01",ends="2025-12-31",email="joiner@example.invalid";
    await query("INSERT INTO business_employees(id,business_account_id,full_name,department,phone,network,created_by) VALUES($1,$2,'Test starter','Sales','08053399994','mtn',$3)",[employee,company,actor]);
    await send("employment",{id:employee,version:0,started:starts,email,title:"Sales",employment:"Contract",branch:"Studio"});
    await send("compensation",{id:employee,effective:starts,base:14500000,allowances:0,currency,rate:0});
    await send("proposePayee",{id:employee,kind:"employee",label:"TEST-STARTER"});
    const current=async()=>(await read(scope)).operations!,ops=await current();
    const roster="staffId,workEmail,beneficiary\nE121,"+email+",TEST-STARTER";
    const input={currency,frequency:"Monthly",starts,ends,due:ends,available:15000000,roster,originalRoster:roster+"-OTHER",rows:[{employee,compensation:ops.compensation.find(c=>c.employee===employee)!.id,method:"wallet"}]};
    await expect(send("payCycle",input)).rejects.toThrow("beneficiaries");
    await send("reviewPayee",{id:ops.payees.find(p=>p.subject===employee)!.id,approve:true},member);
    await expect(send("payCycle",{...input,roster:roster+"-OTHER"})).rejects.toThrow("roster");
    const rule={branch:"Studio",department:"Sales",source:"wallet",kind:"payroll",floor:14500000,review:"Approver"};
    const policy={currency,threshold:20000000,reason:"Test staff review",version:ops.people!.controls.find(c=>c.currency===currency)?.version||0,rules:[rule]};
    await send("limitRule",policy);
    const id=await send("payCycle",input);
    await send("cycleStep",{id,expectedState:"draft",next:"review"});
    const approve=()=>send("cycleStep",{id,expectedState:"review",next:"approved",note:"Verified the beneficiary and effective pay."},member);
    await approve();
    expect((await current()).cycles.find(c=>c.id===id)?.state).toBe("review");
    await send("limitRule",{...policy,version:policy.version+1,rules:[{...rule,review:"Finance"}]});
    await approve();
    const summary=async(key:string)=>{const desk=await read(scope);return cycleSummary(desk,desk.operations!.cycles.find(x=>x.id===key)!);};
    const dec=(await summary(id)).entries[0];
    expect((await current()).people!.reviews).toEqual(expect.arrayContaining([expect.objectContaining({subject:id,note:"Verified the beneficiary and effective pay."})]));
    const role={name:"Prepare only",permissions:["payCycle","submitBatch"]};
    await expect(send("paymentProfile",role,member)).rejects.toThrow("Owner");
    await expect(send("paymentProfile",{...role,permissions:["owner"]})).rejects.toThrow();
    const profile=await send("paymentProfile",role);
    const assignment={id:member,version:0,profile,reason:"Separate preparation and approval"};
    await send("assignPaymentProfile",assignment);
    await expect(send("assignPaymentProfile",assignment)).rejects.toThrow("Refresh");
    expect((await read({company,actor:member})).operations!.oversight!.members).toEqual([]);
    await expect(send("cyclePay",{id},member)).rejects.toThrow("profile");
    await expect(send("cycleStep",{id,next:"approved"},member)).rejects.toThrow("profile");
    await expect(send("cyclePay",{id,expectedState:"approved",rows:[{id:dec.d.id,expected:"approved",attempts:0,scenario:"approve"}]})).rejects.toThrow("Current independent");
    await send("assignPaymentProfile",{...assignment,version:1,profile:null,reason:"End review"});
    await expect(send("cyclePay",{id,expectedState:"approved",rows:[{id:dec.d.id,expected:"approved",attempts:0,scenario:"approve"}]})).rejects.toThrow("Current independent");
    await send("cycleStep",{id,expectedState:"approved",next:"approved"},member);
    expect((await current()).people!.reviews.filter(x=>x.subject===id&&x.expired).length).toBeGreaterThan(0);

    await send("cyclePay",{id,expectedState:"approved",rows:[{id:dec.d.id,expected:"approved",attempts:0,scenario:"approve"}]});
    const next=await send("payCycle",{...input,starts:"2026-01-01",ends:"2026-01-31",due:"2026-01-31"});
    expect((await summary(id)).status).toBe("completed");
    expect((await summary(next)).status).toBe("draft");
    expect((await summary(next)).entries[0].p!.id).not.toBe(dec.p!.id);
    expect((await current()).rosters!.find(x=>x.id===id)).toMatchObject({source:roster,original:roster+"-OTHER"});
    expect(dec.d.body.base).toBe(14500000);
    expect((await query("SELECT roster::text FROM business_books.pay_cycles WHERE id=$1",[id])).rows[0].roster).not.toContain(email);
    await send("limitRule",{...policy,version:policy.version+2,rules:[],threshold:900000000000});
   }finally{if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;
    if(prior===undefined)delete process.env.PII_MASTER_KEY;else process.env.PII_MASTER_KEY=prior;}
 });
 it("keeps employment separate from access and reconciles mixed payroll without resending a success",async()=>{
   const saved=process.env.BUSINESS_BOOKS,prior=process.env.PII_MASTER_KEY;
   process.env.BUSINESS_BOOKS="true";process.env.PII_MASTER_KEY=Buffer.alloc(32,45).toString("base64");
   try{
    const rows=[];
    const starts="2025-04-01",ends="2025-04-30";
    for(const [n,method] of ["card","wallet","transfer"].entries()){
     const id=randomUUID();
     await query("INSERT INTO business_employees(id,business_account_id,full_name,phone,network,created_by) VALUES($1,$2,'Synthetic staff',$3,'mtn',$4)",[id,company,"0805002222"+n,actor]);
     const profile={id,version:0,started:"2025-01-01",email:"staff"+n+"@example.invalid",title:"Designer",employment:"Contract",branch:"Showroom"};
     await expect(send("employment",profile,member)).rejects.toThrow();
     await send("employment",profile);
     await expect(send("employment",profile)).rejects.toThrow();
     await send("compensation",{id,effective:starts,base:100000,allowances:10000,currency,rate:500});
     await send("proposePayee",{id,kind:"employee",label:"TEST-WORKER-"+n});
     const ops=(await read(scope)).operations!;
     await send("reviewPayee",{id:ops.payees.find(x=>x.subject===id)!.id,approve:true},member);
     rows.push({employee:id,method,compensation:ops.compensation.find(x=>x.employee===id)!.id,bonus:2000,overtime:3000,statutory:1000,deductions:4000});
    }
    const preparer=randomUUID();
    await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Claimant',2,'verified',$3)",[preparer,preparer+"@example.invalid",preparer.slice(0,8)]);
    await query("INSERT INTO business_team_members(business_account_id,user_id,role,invited_by) VALUES($1,$2,'preparer',$3)",[company,preparer,actor]);
    const claimId=await send("expense",{category:"Reimbursement",employee:rows[0].employee,amount:2500,currency,due,name:"Site visit",reference:randomUUID()},preparer);
    const value=Buffer.from("%PDF-1.4\nSynthetic trip receipt\n%%EOF").toString("base64");
    await evidence({company,actor:preparer},{action:"addEvidence",kind:"expense",id:claimId,expected:0,value});
    await send("reviewClaim",{id:claimId},member);
    await send("approve",{id:claimId});
    const second=await send("expense",{category:"Reimbursement",employee:rows[0].employee,amount:700,currency,due,name:"Return travel",reference:randomUUID()},preparer);
    await evidence({company,actor:preparer},{action:"addEvidence",kind:"expense",id:second,expected:0,value});
    await send("reviewClaim",{id:second},member);await send("approve",{id:second});
    const claims=[{id:claimId,amount:2500},{id:second,amount:700}];
    const multi={starts,ends,due:ends,currency,frequency:"Monthly",available:400000,rows:[{...rows[0],claims,reimbursement:3200}]};
    await expect(send("payCycle",{...multi,rows:[{...rows[0],claims:[claims[0],claims[0]],reimbursement:5000}]})).rejects.toThrow("only once");
    const draft=await send("payCycle",multi);
    await expect(pay(second,700)).rejects.toThrow("payroll test");
    await send("cycleStep",{id:draft,expectedState:"draft",next:"cancelled",reason:"Separate claims"});
    const input={starts,ends,due:ends,currency,frequency:"Monthly",available:332500,rows:rows.map((r,i)=>i?r:{...r,claimId,reimbursement:2500})};
    await expect(send("payCycle",{...input,rows:[{...rows[1],claimId,reimbursement:2500}]})).rejects.toThrow("reimbursement");
    await expect(send("payCycle",{...input,available:332499})).rejects.toThrow("Insufficient");
    const id=await send("payCycle",input);
    await expect(send("payCycle",input)).rejects.toThrow();
    const summary=async()=>{const desk=await read(scope);return cycleSummary(desk,desk.operations!.cycles.find(x=>x.id===id)!);};
    expect((await summary()).total).toBe(332500);
    await expect(pay(claimId,2500)).rejects.toThrow("payroll test");
    const limited=await read({company,actor:preparer});
    expect(limited.operations?.workers).toEqual([]);
    expect(limited.operations?.compensation).toEqual([]);
    expect(limited.operations?.cycles).toEqual([]);
    expect(limited.documents.some(d=>d.kind==="payroll")).toBe(false);
    await expect(send("payCycle",{...input,starts:"2025-05-01",ends:"2025-05-31",due:"2025-05-31"})).rejects.toThrow("reimbursement");
    const step=(expectedState:string,next:string,user=actor)=>send("cycleStep",{id,expectedState,next},user);
    await step("draft","review");
    await expect(step("review","approved")).rejects.toThrow();
    await step("review","approved",member);
    const entries=(await summary()).entries;
    const make=(method:string,expected:string,scenario:string,attempts:number)=>({id:entries.find(x=>x.p?.method===method)!.d.id,expected,scenario,attempts});
    const run=(...list:object[])=>send("cyclePay",{id,expectedState:"approved",rows:list});
    const a=make("card","approved","decline",0),w=make("wallet","approved","approve",0),t=make("transfer","approved","pending",0);
    await query("UPDATE service_controls SET mode='maintenance' WHERE service='payroll'");
    try{
      await expect(run(a,w,t)).rejects.toThrow("paused");
      expect((await summary()).entries.every(x=>x.p?.state==="approved")).toBe(true);
      expect((await read(scope)).operations!.attempts.filter(x=>[a.id,w.id,t.id].includes(x.document))).toHaveLength(0);
    }finally{await query("UPDATE service_controls SET mode='internal' WHERE service='payroll'");}
    await run(a,w,t);
    const current=(await read(scope)).operations!.people!.controls.find(c=>c.currency===currency)!;
    await send("limitRule",{currency,version:current.version,threshold:current.threshold,reason:"Policy change after partial run"});
    await step("approved","approved",member);
    expect((await summary()).entries.map(x=>x.p?.state).sort()).toEqual(["confirmed","failed","pending"]);
    await expect(run({...w,attempts:1})).rejects.toThrow();
    expect((await summary()).status).toBe("processing");
    await expect(run(w)).rejects.toThrow();
    await expect(run(make("transfer","pending","pending",1))).rejects.toThrow();
    await run(make("transfer","pending","receive",1));
    expect((await summary()).status).toBe("partially successful");
    const retry=make("card","failed","approve",1);
    await expect(run(retry,w)).rejects.toThrow();
    await run(retry);
    await expect(run(retry)).rejects.toThrow();
    expect(await summary()).toMatchObject({status:"completed",settled:332500});
    await expect(step("approved","approved",member)).rejects.toThrow("No remaining");
    expect((await summary()).entries.every(x=>x.d.paid===0)).toBe(true);
    await expect(pay(w.id,1000)).rejects.toThrow();
    expect((await read(scope)).documents.find(x=>x.id===claimId)?.paid).toBe(0);
    await pay(claimId,2500);
    expect((await query("SELECT 1 FROM business_team_members WHERE business_account_id=$1 AND user_id=$2",[company,rows[0].employee])).rowCount).toBe(0);
    await send("employmentState",{id:rows[0].employee,version:1,state:"suspended"});
    await expect(send("payCycle",{...input,starts:"2025-05-01",ends:"2025-05-31",due:"2025-05-31"})).rejects.toThrow();
    await send("employmentState",{id:rows[0].employee,version:2,state:"offboarded"});
    await expect(send("employmentState",{id:rows[0].employee,version:3,state:"active"})).rejects.toThrow();
   }finally{
    if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;
    if(prior===undefined)delete process.env.PII_MASTER_KEY;else process.env.PII_MASTER_KEY=prior;
   }
 });
 it("imports a complete roster once and rolls back the entire batch on conflicts",async()=>{
   const header=["type","name","email","phone","address"];
   const rows=[header,["customer","Company A","","08011111111",""],["supplier","Company B","","",""]];
   await send("importContacts",{rows});
   await expect(send("importContacts",{rows:[header,["customer","Rollback","","",""],rows[1]]})).rejects.toThrow();
   const names=(await query<{name:string}>("SELECT name FROM business_books.contacts WHERE company=$1",[company])).rows.map(c=>c.name);
   expect(names).toContain("Company B");
   expect(names).not.toContain("Rollback");
 });
 it("isolates businesses and revokes access",async()=>{
   expect((await read({actor,company:other})).contacts).toEqual([]);
   await expect(read({actor:member,company:other})).rejects.toThrow();
   const id=await contact("Secret");
   await expect(command({actor,company:other},{action:"archive",id},randomUUID())).rejects.toThrow();
   await query("UPDATE business_team_members SET status='removed' WHERE business_account_id=$1 AND user_id=$2",[company,member]);
   await expect(read({actor:member,company})).rejects.toThrow();
 });

});
