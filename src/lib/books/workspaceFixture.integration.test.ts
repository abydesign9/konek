import {randomUUID} from "node:crypto";
import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {query,withTransaction} from "@/lib/db";
import {syntheticBooks} from "./synthetic";
import {command,read} from "./service";
import {reviewInvoice} from "./collection";
import {report} from "./report";
import {manageBooks} from "./admin";
import {GET} from "@/app/api/v1/business/books/records/route";
import {createApiKey} from "@/lib/business/apiKeyService";
import {recordScopes} from "./model";
import {uuid} from "./inputs";

// Only imported by Vitest. An explicit local fixture target must be disposable,
// synthetic, already verified, and have no Books history. Never provision a login.
async function populate(company:string){
 if(!uuid(company)||!await withTransaction(syntheticBooks))throw Error("Isolated fixture required");
 const {rows:[owner]}=await query(`SELECT u.id FROM business_accounts b JOIN users u ON u.id=b.owner_user_id
   WHERE b.id=$1 AND b.legal_name='Forma Studio Fixture' AND b.kyb_status='verified'
   AND lower(u.email) LIKE '%@example.invalid' AND u.status='active'
   AND NOT EXISTS (SELECT 1 FROM business_books.config WHERE company=b.id)
   AND NOT EXISTS (SELECT 1 FROM business_team_members WHERE business_account_id=b.id)`,[company]);
 if(!owner)throw Error("Use an empty, dedicated Forma Studio Fixture workspace");
 const scope={actor:owner.id,company};
 const add=async(action:string,body:Record<string,unknown>)=>(await command(scope,{action,...body},randomUUID())).id;
 const currency="NGN",due=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
 const contact=await add("contact",{kind:"customer",name:"Lagos Studio",email:"accounts@example.invalid"});
 const vendor=await add("contact",{kind:"supplier",name:"Linen Works"});
 const item=await add("item",{sku:"DSN-01",name:"Design services",kind:"service",unit:"project",currency,price:100000000});
 const stock=await add("item",{sku:"LIN-20",name:"Cotton linen set",kind:"stock",unit:"set",currency,price:500000});
 const sale={contact,currency,due,lines:[{item,quantity:1,price:100000000}]};
 const invoice=await add("invoice",sale);
 await add("payment",{id:invoice,method:"Cash",reference:"FIXTURE-DEPOSIT-01",amount:70000000});
 await add("credit",{id:invoice,amount:5000000,reason:"Sample design adjustment"});
 await add("reminders",{id:invoice,days:[-7,0,3]});
 await add("quote",{...sale,depositRate:3000});
 await add("purchase",{contact:vendor,currency,due,lines:[{item:stock,quantity:12,price:250000}]});
 await add("expense",{name:"Delivery",category:"Operating",amount:2500000,currency,due,reference:"FIXTURE-EXP-01"});
 const employee=randomUUID();
 await query("INSERT INTO business_employees(id,business_account_id,full_name,phone,network,created_by) VALUES($1,$2,'Fixture Employee','08000000000','mtn',$3)",[employee,company,scope.actor]);
 const payroll=await add("payroll",{employee,due,period:due.slice(0,7),currency,base:20000000,allowances:500000,bonus:0,incentive:0,deductions:100000});
 return {scope,invoice,payroll};
}

describe.skipIf(!process.env.DATABASE_URL)("Business and Admin workspace samples",()=>{
 const actor=randomUUID(),company=randomUUID(),reviewer=randomUUID();
 beforeAll(async()=>{
  vi.stubEnv("BUSINESS_BOOKS","true");
  if(!await withTransaction(syntheticBooks))throw Error("Local synthetic database only");
 });
 afterAll(()=>vi.unstubAllEnvs());
 it.skipIf(!!process.env.RAVIION_FIXTURE_COMPANY)("puts linked records in ordinary Books and Admin views without settling simulated checkouts",async()=>{
  const second=randomUUID();
  for(const id of [actor,reviewer,second])await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Fixture',2,'verified',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
  for(const id of [reviewer,second])await query("INSERT INTO admin_users(id,email,role) VALUES ($1,$2,'super_admin')",[id,id+"@example.invalid"]);
  await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,kyb_status,business_type) VALUES($1,$2,'Forma Studio Fixture','verified','sme')",[company,actor]);
  const {scope,invoice,payroll}=await populate(company);
  await expect(populate(company)).rejects.toThrow(/empty/);
  await expect(command(scope,{action:"approve",id:payroll},randomUUID())).rejects.toThrow();
  const {token}=await command(scope,{action:"requestInvoice",id:invoice,validDays:3,guest:true},randomUUID());
  const attempt=(adapter:string,scenario:string,amount:number,expected:number,reference=randomUUID())=>
    reviewInvoice(token,"view",null,{reference,adapter,scenario,amount,expected,reverses:null});
  const decline=await attempt("card","decline",10000000,25000000);
  expect(decline.simulation?.balance).toBe(25000000);
  const payment=randomUUID();
  for(let i=0;i<2;i++)expect((await attempt("card","approve",10000000,25000000,payment)).simulation?.balance).toBe(15000000);
  expect((await attempt("wallet","approve",5000000,15000000)).simulation?.balance).toBe(10000000);
  const transfer=await attempt("transfer","pending",10000000,10000000);
  expect(transfer.simulation?.pending?.amount).toBe(10000000);
  const desk=await read(scope);
  expect(report(desk,"NGN").receivable).toBe(25000000);
  expect(desk.contacts).toHaveLength(2);
  expect(desk.items).toHaveLength(2);
  expect(desk.payments).toHaveLength(1);
  expect((await manageBooks(reviewer,company)).summary?.invoices).toBe(1);
  vi.stubEnv("SESSION_SECRET",randomUUID()+randomUUID());
  const key=await createApiKey(company,actor,"Catalog","sandbox");
  const fields=recordScopes.filter(x=>x!=="bills");
  const review=(staff:string,action:string,revision:number,records:string[])=>manageBooks(staff,company,{plan:"offer",reason:"Synthetic record access",
    offer:{action,revision,terms:{name:"Growth",monthly:250000,annual:2500000,trialDays:14,graceDays:2,requests:20,records}}});
  await expect(review(reviewer,"propose",0,["payroll"])).rejects.toThrow();
  await expect(review(reviewer,"propose",0,["orders","orders"])).rejects.toThrow();
  await review(reviewer,"propose",0,fields);
  await expect(review(reviewer,"approve",1,fields)).rejects.toThrow(/another authorised/);
  await review(second,"approve",1,fields);
  const grant={action:"sandboxPlan",version:0,credential:key.id,revision:1,cadence:"trial"};
  await expect(command(scope,grant,randomUUID())).rejects.toThrow(/Confirm/);
  await expect(command(scope,{...grant,acceptedRecords:["orders"]},randomUUID())).rejects.toThrow(/Confirm/);
  await command(scope,{...grant,acceptedRecords:fields},randomUUID());
  const fetchRecords=(field:string)=>GET(new Request("https://fixture.invalid/api/v1/business/books/records?resource="+field,{headers:{authorization:"Bearer "+key.key}}));
  for(const resource of fields){
    const response=await fetchRecords(resource);
    expect(response.status,resource).toBe(200);
    const page=await response.json();
    expect(page).toMatchObject({resource,page:1,next:null});
    expect(JSON.stringify(page)).not.toMatch(/reference|example.invalid|contact|employee|company|FIXTURE-DEPOSIT/);
    if(resource==="products")expect(page.records).toHaveLength(2);
    if(resource==="inventory")expect(page.records).toHaveLength(1);
    if(resource==="receipts")expect(page.records[0]).toMatchObject({amount_minor:"70000000"});
  }
  expect((await fetchRecords("bills")).status).toBe(403);
  for(const invalid of ["payroll","products&page=0","orders&resource=products","inventory&view=summary"])
    expect((await fetchRecords(invalid)).status).toBe(400);
  await command(scope,{action:"sandboxPlan",credential:null,version:1},randomUUID());
  expect((await fetchRecords("products")).status).toBe(403);
  expect((await query("SELECT 1 FROM transactions WHERE user_id=$1",[actor])).rowCount).toBe(0);
 });
 if(process.env.RAVIION_FIXTURE_COMPANY)it("populates the explicitly selected local training workspace",async()=>{
   await populate(process.env.RAVIION_FIXTURE_COMPANY!);
 });
});
