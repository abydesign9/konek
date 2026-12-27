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
 it("keeps original customer snapshots, rejects stale edits and retires replaced links",async()=>{
   const c=await contact("First name"),sku=await item("Consulting");
   const original=await issue("quote",c,sku,1000);
   await send("send",{id:original});
   const {token}=await command(scope,{action:"share",id:original},randomUUID()) as {token:string};
   const version=(await read(scope)).contacts.find(x=>x.id===c)!.version;
   const fix={id:c,version,kind:"customer",name:"Updated name"};
   await send("correct",fix);
   await expect(send("correct",fix)).rejects.toThrow();
   const next=await issue("quote",c,sku,2000,{revises:original});
   await expect(issue("quote",c,sku,2000,{revises:original})).rejects.toThrow();
   await expect(respond(token,"accept")).rejects.toThrow();
   const records=(await read(scope)).documents;
   expect(records.find(d=>d.id===original)).toMatchObject({state:"superseded",body:{contact:"First name"}});
   expect(records.find(d=>d.id===next)).toMatchObject({state:"draft",source:original,body:{contact:"Updated name"}});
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
