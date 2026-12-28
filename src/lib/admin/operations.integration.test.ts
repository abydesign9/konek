import {randomUUID} from "node:crypto";
import {describe,beforeAll,it,expect,vi} from "vitest";
import {POST as guest} from "@/app/api/pay-invoice/route";
import {subscribe} from "@/lib/commerce/service";
import {query} from "@/lib/db";
import {operations} from "./operations";
import {command,checkout,desk} from "@/lib/commerce/service";
import {getBalance} from "@/lib/ledger/balance";
import {getBusinessWalletAccount} from "@/lib/ledger/accounts";
const maker=randomUUID(),checker=randomUUID(),support=randomUUID(),company=randomUUID(),actor=randomUUID();
const op=(admin:string,action:string,b:Record<string,unknown>={})=>operations(admin,{area:"finance",action,reason:"Duplicate",evidence:"Case-"+randomUUID(),...b});
describe.skipIf(!process.env.DATABASE_URL)("operations",()=>{
 beforeAll(async()=>{
  if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok)throw Error("Lab only");
  for(const id of [maker,checker,support,actor]){
   const email=id+"@example.invalid";
   await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Lab',5,'verified',$3)",[id,email,id.slice(0,8)]);
   if(id!==actor)await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,$3)",[id,email,id===support?"support":"finance"]);
  }
  await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES($1,$2,'Lab Agency','sme','verified')",[company,actor]);
 });
 it("allows only scoped case work when simulations are disabled",async()=>{
  vi.stubEnv("ENABLE_MOCKS","false");
  try {
   for(const action of ["approve","export","propose","receipt","postCorrection","requestRoute","restrict","find"]){
    await expect(op(maker,action)).rejects.toThrow("unavailable");
   }
   await expect(op(support,"view")).rejects.toThrow("Permission");
   const reference=randomUUID();
   const opened=await op(support,"open",{area:"support",id:reference,priority:"urgent",partner:"internal",jurisdiction:"NG"});
   if(!("id" in opened))throw Error("Missing case");
   const state=await op(support,"view",{area:"support"});
   if(!("cases" in state))throw Error("Missing queue");
   expect(state.cases.some((c:{id:string;reference:string})=>c.id===opened.id&&c.reference===reference)).toBe(true);
   expect(state).not.toHaveProperty("balances");
   expect(state).not.toHaveProperty("refunds");
   await op(support,"assigned",{area:"support",id:opened.id,version:1});
   await expect(op(support,"resolved",{area:"support",id:opened.id,version:1})).rejects.toThrow();
   await op(support,"resolved",{area:"support",id:opened.id,version:2});
   await op(support,"closed",{area:"support",id:opened.id,version:3});
  } finally {vi.unstubAllEnvs();}
 });
 it("checks permission, assignment, version, deadline and permanent audit history",async()=>{
  await expect(op(support,"view")).rejects.toThrow();
  await expect(op(support,"export",{area:"support"})).rejects.toThrow();
  const result=await op(support,"open",{area:"support",priority:"urgent",partner:"issuer",jurisdiction:"NG",id:randomUUID()});
  const id="id" in result?result.id:null;
  const flow=(action:string,version:number)=>op(support,action,{id,area:"support",version});
  await expect(flow("closed",1)).rejects.toThrow();
  await flow("assigned",1);await expect(flow("partner",1)).rejects.toThrow();
  await flow("escalate",2);await flow("partner",3);await flow("resolved",4);await flow("closed",5);
  expect((await query("SELECT state,due-created_at<=interval '15 minutes' AS ok FROM ops_cases WHERE id=$1",[id])).rows[0]).toMatchObject({state:"closed",ok:true});
  await expect(query("DELETE FROM ops_history WHERE subject=$1",[id])).rejects.toThrow();
  const view=await op(maker,"export");
  expect(view).toHaveProperty("missing");expect(view).toHaveProperty("balances");
 });
 it("reissues only a safe receipt to the original inbox once",async()=>{
  const id=randomUUID();
  await query("INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor) VALUES($1,$2,$3,'data','delivered','NGN',12500)",[id,actor,randomUUID()]);
  await op(support,"receipt",{area:"support",id});
  await expect(op(support,"receipt",{area:"support",id})).rejects.toThrow();
  expect((await query("SELECT 1 FROM notifications WHERE user_id=$1 AND channel='in_app' AND body LIKE $2",[actor,"%"+id])).rowCount).toBe(1);
 });
 it("keeps original receipts, opt-out and active cases accessible while a stale client cannot pay",async()=>{
  const s={actor,company};
  const {id}=await command(s,{action:"draft",reference:"PAUSE",lines:[{name:"Design",quantity:1,unit:20000}],currency:"USD",tax:0,discount:0,due:new Date(Date.now()+86400000).toISOString()},randomUUID());
  const version=(await desk(s)).invoices.find(x=>x.id===id)!.version;
  const {token}=await command(s,{action:"issue",id,version},randomUUID());
  const call=(action:string,key:string)=>guest(new Request("https://fixture.invalid/api/pay-invoice",{
   method:"POST",headers:{"Idempotency-Key":key},body:JSON.stringify({action,token,version,method:"lab",amount:5000,currency:"USD"})}));
  const key=randomUUID();
  const original=await (await call("pay",key)).json();
  expect(original.outcome).toBe("settled");
  await subscribe(token!,actor,true);
  const opened=await op(support,"open",{area:"support",id:original.receipt,priority:"urgent",partner:"internal",jurisdiction:"NG"});
  if(!("id" in opened))throw Error("Missing case");
  try{
   for(const control of ["KONEK_PROVIDER_DISABLED","KONEK_PROGRAMME_REVOKED"]){
    vi.stubEnv(control,"true");
    const view=await call("view",key);
    expect(view.headers.get("cache-control")).toContain("no-store");
    expect(await view.json()).toMatchObject({closed:true,paused:true,paid:"5000"});
    expect((await call("pay",randomUUID())).status).toBe(503);
    expect(await (await call("pay",key)).json()).toMatchObject({receipt:original.receipt,outcome:"settled"});
    await expect(subscribe(token!,actor,true)).rejects.toThrow();
    await subscribe(token!,actor,false);
    const invoice=(await desk(s)).invoices.find(x=>x.id===id)!;
    expect(invoice.receipts).toHaveLength(1);
    const report=await op(support,"view",{area:"support"});
    if(!("cases" in report))throw Error("Missing case list");
    expect(report.cases).toContainEqual(expect.objectContaining({id:opened.id,state:"open"}));
    vi.unstubAllEnvs();
   }
  }finally{vi.unstubAllEnvs();}
  expect(await (await call("view",key)).json()).toMatchObject({closed:false,paused:false});
  await op(support,"assigned",{area:"support",id:opened.id,version:1});
  const proposal=await op(maker,"propose",{id:original.receipt,amount:5000,destination:"original",evidence:randomUUID()});
  if(!("id" in proposal))throw Error("Missing refund");
  await op(checker,"approve",{id:proposal.id});
  expect(await (await call("view",key)).json()).toMatchObject({returned:"5000"});
 });
 it("prevents support, self approval, duplicate evidence, excess and concurrent second return",async()=>{
  const s={actor,company};
  const {id}=await command(s,{action:"draft",reference:"TEST",lines:[{name:"Service",quantity:1,unit:20000}],currency:"USD",tax:0,discount:0,due:new Date(Date.now()+86400000).toISOString()},randomUUID());
  const version=(await desk(s)).invoices.find(x=>x.id===id)!.version;
  const {token}=await command(s,{action:"issue",id,version},randomUUID());
  const payment=await checkout(token!,{amount:20000,key:randomUUID(),version});
  const receipt="receipt" in payment?payment.receipt:null;
  const b={id:receipt,amount:5000,destination:"original",evidence:randomUUID()};
  await expect(op(support,"propose",b)).rejects.toThrow();
  const p=await op(maker,"propose",b);
  const confirm={id:"id" in p?p.id:null};
  await expect(op(maker,"approve",confirm)).rejects.toThrow();
  await expect(op(support,"approve",confirm)).rejects.toThrow();
  await Promise.all([op(checker,"approve",confirm),op(checker,"approve",confirm)]);
  expect(await getBalance(await getBusinessWalletAccount(company,"USD"))).toBe(15000);
  await expect(op(maker,"propose",b)).rejects.toThrow();
  await expect(op(maker,"propose",{...b,amount:15001,evidence:randomUUID()})).rejects.toThrow();
  const last=await op(maker,"propose",{...b,amount:15000,evidence:randomUUID()});
  await op(checker,"approve",{id:"id" in last?last.id:null});
  expect((await desk(s)).invoices.find(x=>x.id===id)!.state).toBe("refunded");
 });
});
