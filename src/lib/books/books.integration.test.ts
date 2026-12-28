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
import {report,aging} from "./report";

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
   const desk=await read(scope);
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
   await manageBooks(first,company,pause);
   expect((await read(scope)).plan).toBe("read_only");
   await expect(contact("Blocked")).rejects.toThrow();
   await expect(manageBooks(first,company,resume)).rejects.toThrow();
   await manageBooks(second,company,resume);
   expect((await query("SELECT 1 FROM audit_log WHERE entity_id=$1 AND action='books_access'",[company])).rowCount).toBe(2);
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
   await send("archive",{id:c});
   await expect(send("generate",{id,cycle:next,due})).rejects.toThrow("archived");
   await send("pause",{id});await expect(send("resume",{id})).rejects.toThrow("archived");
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
 it("imports a complete roster once and rolls back the entire batch on conflicts",async()=>{
   const header=["type","name","email","phone","address"];
   const rows=[header,["customer","Company A","","08011111111",""],["supplier","Company B","","",""]];
   await send("importContacts",{rows});
   await expect(send("importContacts",{rows:[header,["customer","Rollback","","",""],rows[1]]})).rejects.toThrow();
   const names=(await read(scope)).contacts.map(c=>c.name);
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
