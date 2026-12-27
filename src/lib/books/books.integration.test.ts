import {randomUUID} from "node:crypto";
import {beforeAll,describe,expect,it} from "vitest";
import {query} from "@/lib/db";
import {command,read} from "./service";
import {report} from "./report";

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
   await expect(pay(id,30000001)).rejects.toThrow();
   const p=await pay(id,30000000);
   expect(report(await read(scope),currency).receivable).toBe(0);
   await send("reverse",{id:p,reason:"Returned transfer"});
   await expect(send("reverse",{id:p,reason:"Replay"})).rejects.toThrow();
   expect(report(await read(scope),currency).receivable).toBe(30000000);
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
 it("isolates businesses and revokes access",async()=>{
   expect((await read({actor,company:other})).contacts).toEqual([]);
   await expect(read({actor:member,company:other})).rejects.toThrow();
   const id=await contact("Secret");
   await expect(command({actor,company:other},{action:"archive",id},randomUUID())).rejects.toThrow();
   await query("UPDATE business_team_members SET status='removed' WHERE business_account_id=$1 AND user_id=$2",[company,member]);
   await expect(read({actor:member,company})).rejects.toThrow();
 });
});
