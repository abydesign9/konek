import {randomUUID} from "node:crypto";
import {describe,beforeAll,it,expect,vi} from "vitest";
import {POST as guest} from "@/app/api/pay-invoice/route";
import {subscribe} from "@/lib/commerce/service";
import {query} from "@/lib/db";
import {operations} from "./operations";
import {command,checkout,desk} from "@/lib/commerce/service";
import {getBalance} from "@/lib/ledger/balance";
import {setCustomerStatus} from "./customerAdmin";
import {postJournal} from "@/lib/ledger/postJournal";
import {getUserWalletAccount,getBusinessWalletAccount,getPlatformAccount} from "@/lib/ledger/accounts";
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
 it("separates sales, fees and exceptions and matches each bank row once",async()=>{
  const saved=process.env.BUSINESS_BOOKS;process.env.BUSINESS_BOOKS="true";
  try{
   const route="test-"+randomUUID();
   async function post(type:string,amount:number,fee=0,status="delivered"){
    const id=randomUUID();
    await query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor,fee_minor,vendor)
      VALUES($1,$2,$3,$4,$5,'NGN',$6,$7,$8)`,[id,actor,randomUUID(),type,status,amount,fee,route]);return id;
   }
   const load=async()=>{const r=await op(maker,"view",{route});if(!("metrics" in r))throw Error("Missing finance");
    type Values=Record<string,string>;
    return r as {metrics:Values[];products:Values[];exposure:Values[]};};
   const airtime=await post("airtime",2000000,120000),id=await post("fund_wallet",700000),other=await post("fund_wallet",14300000);
   const zero={cost:0,loss:0,tax:0,passThrough:0,refund:0,rate:"v3"};
   expect((await load()).metrics.find(x=>x.type==="airtime")?.net_fees).toBeNull();
   await expect(op(support,"reportCosts",{...zero,id})).rejects.toThrow();
   await op(checker,"reportCosts",{...zero,id:airtime,cost:25000,tax:10000,passThrough:5000});
   for(const ref of [id,other])await op(checker,"reportCosts",{...zero,id:ref});
   const create={priority:"standard",partner:"payout",jurisdiction:"NG",id};
   const created=await op(maker,"open",create);
   if(!("id" in created))throw Error("Case not created");
   const key=created.id;
   const totals=async()=>{
    const {metrics,products,exposure}=await load();
    return {value:metrics.reduce((n,x)=>n+Number(x.volume),0),fees:metrics.reduce((n,x)=>n+Number(x.net_fees),0),
     product:products.find(x=>x.product==="All products")?.net,open:exposure.find(x=>x.currency==="NGN")};
   };
   const fixed={value:17000000,fees:80000,product:"2000000"};
   expect(await totals()).toMatchObject({...fixed,open:{unassigned:"1",amount:"700000"}});
   await op(maker,"assigned",{id:key,version:1});
   expect(await totals()).toMatchObject({...fixed,open:{assigned:"1",unassigned:"0",amount:"700000"}});
   await expect(op(maker,"resolved",{id:key,version:2})).rejects.toThrow("bank row");
   const input={id,currency:"NGN",amount:700000,row:3,evidence:"Bank file 17"};
   await expect(op(checker,"recordBankLine",{...input,amount:700001})).rejects.toThrow();
   const row=await op(checker,"recordBankLine",input);
   if(!("id" in row))throw Error("No line");
   await expect(op(checker,"recordBankLine",{...input,evidence:"bank file 17"})).rejects.toThrow("already");
   const match={line:row.id,id:key,version:2};
   await expect(op(checker,"matchSettlement",match)).rejects.toThrow();
   await op(maker,"matchSettlement",match);
   await expect(op(maker,"matchSettlement",match)).rejects.toThrow();
   expect(await totals()).toEqual({...fixed,open:undefined});
   await expect(query("DELETE FROM ops_bank_matches WHERE line=$1",[row.id])).rejects.toThrow();
   const data=await post("data",800000);
   await op(checker,"reportCosts",{...zero,id:data,refund:200000});
   await post("electricity",500000,0,"failed");
   expect((await load()).products.find(x=>x.product==="All products")).toMatchObject({gross:"2800000",net:"2600000",fulfilled:"2",failures:"1"});
  }finally{if(saved===undefined)delete process.env.BUSINESS_BOOKS;else process.env.BUSINESS_BOOKS=saved;}
 });
 it("shows only aggregate cohort counts and separates conversion from retention",async()=>{
   const ids=Array.from({length:100},()=>randomUUID());
   const month="date_trunc('month',now() AT TIME ZONE 'Africa/Lagos')-interval '5 months'";
   await query("INSERT INTO users(id,email,full_name,referral_code,created_at) SELECT id,id::text||'@example.invalid','Campus tester',left(id::text,8),("+month+")+interval '6 days' FROM unnest($1::uuid[]) AS t(id)",[ids]);
   await query("INSERT INTO admin_signup_sources(member,channel,evidence) SELECT id,'Campus',id::text FROM unnest($1::uuid[]) AS t(id)",[ids]);
   for(const [count,delta] of [[42,0],[21,1]])await query("INSERT INTO transactions(user_id,idempotency_key,type,status,currency,amount_minor,created_at) SELECT id,id::text||$2::text,'airtime','delivered','NGN',2000,("+month+")+interval '10 days'+$2::int*interval '1 month' FROM unnest($1::uuid[]) AS t(id)",[ids.slice(0,count),delta]);
   const result=await op(maker,"view");
   if(!("cohorts" in result))throw Error("Missing cohort totals");
   expect(result.cohorts).toEqual(expect.arrayContaining([expect.objectContaining({channel:"Campus",signups:"100",first_purchase:"42",returned:"21",conversion_percent:"42.00",retention_percent:"50.00"})]));
   expect(JSON.stringify(result.cohorts)).not.toMatch(/Campus tester|@example|user_id/);
   const limited=await op(support,"view",{area:"support"});
   expect(limited).toMatchObject({cohorts:[],funds:[],exposure:[],bank:[]});
 });
 it("keeps a linked owner active with an unsettled credit, preserves the balance and gives one in-app reason",async()=>{
   const owner=randomUUID(),biz=randomUUID();
   await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Business owner',2,'verified',$3)",[owner,owner+"@example.invalid",owner.slice(0,8)]);
   await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES($1,$2,'Closure fixture','sme','verified')",[biz,owner]);
   const wallet=await getBusinessWalletAccount(biz,"NGN"),gateway=await getPlatformAccount("NGN","gateway"),hold=await getPlatformAccount("NGN","payroll_hold");
   const record=async(from:string,to:string,n:number)=>postJournal({description:"Test business balance",journalType:"adjustment",
     entries:[{accountId:from,currency:"NGN",amountMinor:-n},{accountId:to,currency:"NGN",amountMinor:n}]});
   const funds=async()=>{
     const report=await op(maker,"view");
     if(!("funds" in report))throw Error("Missing liabilities");
     const ngn=report.funds.find((r:{currency:string})=>r.currency==="NGN");
     return [Number(ngn?.liability||0),Number(ngn?.payroll_reserved||0),Number(ngn?.available||0)];
   };
   const before=await funds();
   await record(gateway,wallet,25000000);await record(wallet,hold,3000000);
   expect((await funds()).map((n,i)=>n-before[i])).toEqual([25000000,3000000,22000000]);
   await record(hold,wallet,3000000);await record(wallet,gateway,23800000);
   for(let i=0;i<2;i++)await expect(setCustomerStatus(owner,"closed",maker)).rejects.toThrow("Account kept open");
   expect(await getBalance(wallet)).toBe(1200000);
   expect((await query("SELECT status FROM users WHERE id=$1",[owner])).rows[0].status).toBe("active");
   expect((await query("SELECT 1 FROM notifications WHERE user_id=$1 AND title='Account closure on hold'",[owner])).rowCount).toBe(1);
   await record(wallet,gateway,1200000);
   await setCustomerStatus(owner,"closed",maker);
   expect((await query("SELECT status FROM users WHERE id=$1",[owner])).rows[0].status).toBe("closed");
   expect((await query("SELECT 1 FROM ledger_entries WHERE account_id=$1",[wallet])).rowCount).toBe(5);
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
 it("posts DEP-42 from a confirmed receipt exactly once with its independent match",async()=>{
  vi.stubEnv("BUSINESS_BOOKS","true");
  try{
   const owner=randomUUID();
   await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Deposit',5,'verified',$3)",[owner,owner+"@example.invalid",owner.slice(0,8)]);
   const wallet=await getUserWalletAccount(owner,"NGN"),gateway=await getPlatformAccount("NGN","gateway");
   await postJournal({journalType:"funding",description:"Opening balance",entries:[
    {accountId:wallet,currency:"NGN",amountMinor:8000000},{accountId:gateway,currency:"NGN",amountMinor:-8000000}]});
   const {txnId:id}=await (await (await import("@/lib/wallet/ngn")).beginFunding(owner,1000000,randomUUID())).json();
   expect(id).toBeTruthy();
   const input={id,currency:"NGN",amount:1000000,row:1,evidence:"DEP-42"};
   await expect(op(checker,"recordBankLine",input)).rejects.toThrow();
   await query("UPDATE ngn_funding_intents SET state='confirmed' WHERE txn_id=$1",[id]);
   await query(`UPDATE transactions SET vendor_response='{"mock_completed":true}' WHERE id=$1`,[id]);
   const line=await op(checker,"recordBankLine",input),item=await op(maker,"open",{id,priority:"standard",partner:"payout",jurisdiction:"NG"});
   if(!("id" in item&&"id" in line))throw Error("No finance records");
   await op(maker,"assigned",{id:item.id,version:1});
   const match={line:line.id,id:item.id,version:2};
   await expect(op(maker,"matchSettlement",{...match,line:randomUUID()})).rejects.toThrow();
   expect(await getBalance(wallet)).toBe(8000000);
   await op(maker,"matchSettlement",match);
   await expect(op(maker,"matchSettlement",match)).rejects.toThrow();
   expect((await query("SELECT state FROM ops_cases WHERE id=$1",[item.id])).rows[0].state).toBe("resolved");
   expect(await getBalance(wallet)).toBe(9000000);
  }finally{vi.unstubAllEnvs();}
 });

});
