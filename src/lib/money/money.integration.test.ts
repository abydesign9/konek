import {stageClose,runCloses} from "./lab";
import {randomUUID} from "node:crypto";
import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {query} from "@/lib/db";
import {setPin} from "@/lib/auth/pin";
import {POST,GET} from "@/app/api/money/route";
import {advance,directory} from "./transfers";
import {execute,openRequest,settleRequest} from "./service";
import {dashboard,statement} from "./read";
import {returnDeposit} from "./returns";
import {closePersonalInflows} from "@/lib/ledger/settlementClose";
import {creditDollarInflow} from "@/lib/dollarAccount/dollarAccountService";
import {beginFunding} from "@/lib/wallet/ngn";
import {POST as complete} from "@/app/api/payments/mock/complete/route";
import {NextRequest} from "next/server";
const user=randomUUID(),other=randomUUID();
let sessionOwner:string|undefined;
vi.mock("@/lib/auth/session",()=>({getSessionUserId:async()=>sessionOwner??user}));
vi.mock("@/lib/notifications/send",()=>({sendNotification:async()=>{}}));
vi.mock("@/lib/promotions/promotionsService",()=>({recordDeposit:async()=>{}}));
const run=(body:Record<string,unknown>,owner=user,key:string=randomUUID())=>execute(owner,body,key);
const balance=async(code:string,owner=user)=>Number((await dashboard(owner)).balances.find(b=>b.code===code)?.available);
const bank=async(i=0,replace?:string)=>{const d=directory[i];return run({action:"beneficiary",bankCode:d.code,name:d.name,accountNumber:d.number,save:true,replace});};
const quote=async(beneficiaryId?:string,gross=50000)=>run({action:"quote",from:beneficiaryId?"GBP":"USD",amountMinor:gross,beneficiaryId,purpose:"family_support"});
const accept=(quoteId:string,key:string=randomUUID(),pin="4829")=>POST(new Request("https://fixture.invalid/api/money",{method:"POST",headers:{"Idempotency-Key":key},body:JSON.stringify({action:"accept",quoteId,pin})}));
const outcome=(id:string,stage:string,result:string)=>query("INSERT INTO money_lab_outcomes(quote_id,stage,outcome,terms) SELECT id,$2,$3,terms FROM money_quotes WHERE id=$1 ON CONFLICT(quote_id,stage) DO UPDATE SET outcome=$3",[id,stage,result]);
const state=async(id:string)=>(await query("SELECT state FROM money_quotes WHERE id=$1",[id])).rows[0].state;
describe.skipIf(!process.env.DATABASE_URL)("global money fixtures",()=>{
 beforeAll(async()=>{
  if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok) throw Error("Lab required");
  for(const id of [user,other]) await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code,country_code) VALUES($1,$2,'Test person',5,'verified',$3,$4)",[id,id+"@example.invalid",id.slice(0,8),id===user?"GB":"NG"]);
  vi.stubEnv("PII_MASTER_KEY",Buffer.alloc(32,17).toString("base64"));
  await setPin(user,"4829");await setPin(other,"4829");
 });
 afterAll(()=>{vi.unstubAllEnvs();vi.restoreAllMocks();});
 it("enforces sender policy, separates currencies and records fees and late evidence",async()=>{
  await expect(run({action:"issue",currency:"GBP",payer:"client"})).rejects.toThrow("payer");
  for(const currency of ["USD","GBP","EUR"]){
   const payer=currency==="USD"?"freelance":"self";
   await run({action:"issue",currency,payer});
   const body={action:"deposit",currency,amountMinor:currency==="GBP"?250400:50000,payer};
   const key=randomUUID();
   const {reference}=await run(body,user,key);
   await run(body,user,key);
   expect(await balance(currency)).toBe(body.amountMinor-400);
   await expect(run({...body,amountMinor:50100},user,key)).rejects.toThrow("different");
   expect(await creditDollarInflow(reference)).toBe(false);
  }
  expect((await statement(user))).toContain("USD,50000,400,49600");
  expect((await dashboard(other)).accounts).toHaveLength(0);
  await query("UPDATE virtual_accounts SET receive_until=now() WHERE user_id=$1 AND currency='EUR'",[user]);
  expect((await dashboard(user)).accounts).toHaveLength(2);
  await expect(run({action:"deposit",currency:"EUR",amountMinor:5100,payer:"self"})).rejects.toThrow("Active");
 });
 it("blocks mismatch, foreign beneficiaries, edited recipients, expired and repriced quotes",async()=>{
  await expect(run({action:"beneficiary",name:"Wrong",bankCode:"044",accountNumber:"0000000011"})).rejects.toThrow("match");
  const target=await bank();
  await expect(run({action:"quote",from:"GBP",amountMinor:50000,beneficiaryId:target.id,purpose:"family_support"},other)).rejects.toThrow("UK");
  const q=await quote(target.id);
  await bank(1,target.id);
  expect((await accept(q.id)).status).toBe(409);
  for(const change of ["expires_at=now()","fee=fee+1,net=net-rate"]){
   const id=(await quote(undefined,1000)).id;
   await query("UPDATE money_quotes SET "+change+" WHERE id=$1",[id]);
   expect((await accept(id)).status).toBe(409);
  }
  expect(await balance("GBP")).toBe(250000);
  expect(await balance("USD")).toBe(49600);
  const replacement=await quote(undefined,1000);
  expect((await query("SELECT source,state FROM money_quotes WHERE id=$1",[replacement.id])).rows[0]).toMatchObject({source:"USD",state:"quoted"});
  expect(await balance("USD")).toBe(49600);
 });
 it("requires fresh PIN, reserves once, preserves unknown, distinguishes sent and received, returns NGN once",async()=>{
  const id=(await quote((await bank()).id)).id,key=randomUUID();
  expect((await accept(id,key,"1234")).status).toBe(401);
  const taps=await Promise.all([accept(id,key),accept(id,key)]);
  expect(taps.map(x=>x.status)).toEqual([202,202]);
  const responses=await Promise.all(taps.map(x=>x.json()));
  expect(responses[0]).toEqual(responses[1]);
  expect((await accept(randomUUID(),key)).status).toBe(409);
  expect((await accept(id)).status).toBe(409);
  expect(await balance("GBP")).toBe(200000);
  await query("UPDATE money_lab_outcomes SET terms=NULL WHERE quote_id=$1",[id]);
  await advance(id);expect(await state(id)).toBe("reserved");
  await query("UPDATE money_lab_outcomes SET terms=(SELECT terms FROM money_quotes WHERE id=$1) WHERE quote_id=$1",[id]);
  await outcome(id,"reserved","unknown");await advance(id);expect(await state(id)).toBe("reserved");
  await outcome(id,"reserved","confirmed");
  await advance(id);expect(await state(id)).toBe("converted");
  // Hold the next stage open so the duplicate dispatch signals race on one instruction.
  await outcome(id,"sent","unknown");
  const signal=async(stage:string,result:string)=>{await outcome(id,stage,result);await advance(id);};
  await Promise.all([signal("converted","confirmed"),signal("converted","confirmed")]);
  expect(await state(id)).toBe("sent");
  await signal("sent","confirmed");
  await signal("reserved","rejected");
  expect(await state(id)).toBe("received");
  const entries=await query(`SELECT e.stage,l.currency,sum(l.amount_minor)::text AS total,
    count(DISTINCT l.journal_id)::int AS postings FROM money_events e JOIN ledger_entries l ON l.journal_id=e.journal_id
    WHERE e.quote_id=$1 GROUP BY e.stage,l.currency ORDER BY e.stage,l.currency`,[id]);
  expect(entries.rows.map(x=>[x.stage,x.currency,x.total,x.postings])).toEqual([
    ["converted","GBP","0",1],["converted","NGN","0",1],["reserved","GBP","0",1],["sent","NGN","0",1]]);
  expect(await balance("GBP")).toBe(200000);
  expect(await statement(user)).toContain(id);
  sessionOwner=other;
  try{
   const response=await GET(new Request("https://fixture.invalid/api/money?statement=1&owner="+user+"&userId="+user));
   expect(response.status).toBe(200);
   expect(await response.text()).toBe(await statement(other));
   expect(await statement(other)).not.toContain(id);
  }finally{sessionOwner=undefined;}
  expect(await balance("NGN")).toBe(0);
  await outcome(id,"received","returned");
  await Promise.all([advance(id),advance(id)]);
  expect(await balance("NGN")).toBe(97500000);
  expect(await state(id)).toBe("returned");
 });
 it("keeps converted NGN on bank failure without retrying FX",async()=>{
  const id=(await quote((await bank()).id)).id;
  expect((await accept(id)).status).toBe(202);
  await advance(id);
  await outcome(id,"converted","rejected");await advance(id);await advance(id);
  expect(await state(id)).toBe("payout_failed");
  expect(await balance("NGN")).toBe(195000000);
  expect(await balance("GBP")).toBe(150000);
 });
 it("releases one rejected conversion and posts a confirmed one only once",async()=>{
  for(const result of ["rejected","confirmed"]){
   const id=(await quote(undefined,10000)).id;
   await run({action:"accept",quoteId:id,pin:"4829"});
   await outcome(id,"reserved",result);await Promise.all([advance(id),advance(id)]);
   expect(await balance("USD")).toBe(result==="rejected"?49600:39600);
  }
  expect(await balance("NGN")).toBe(209925000);
 });
 it("keeps a spent deposit in review without overdrawing or erasing it",async()=>{
  const r=(await query("SELECT vendor_ref FROM transactions WHERE user_id=$1 AND currency='USD' AND type='dollar_inflow'",[user])).rows[0];
  const proof={provider:"mock_fincra",reference:r.vendor_ref,owner:user,net:49600,eventId:randomUUID(),currency:"USD"};
  expect(await returnDeposit(proof)).toBe("review");
  expect(await balance("USD")).toBe(39600);
 });
 it("opening is read-only, decline, expiry, revocation and verified payment are exclusive",async()=>{
  const create=async()=>{
   const r=await run({action:"request",currency:"NGN",amountMinor:2000,purpose:"Books",hours:24},other);
   return (await dashboard(other)).requests.find(x=>x.id===r.id)!;
  };
  for(const action of ["decline","revoke","expire","pay"]){
   const r=await create();
   expect((await openRequest(r.token)).purpose).toBe("Books");
   expect(await balance("NGN",other)).toBe(0);
   if(action==="expire") await query("UPDATE money_requests SET expires_at=now() WHERE id=$1",[r.id]);
   else if(action==="pay"){
    const data=await run({action,token:r.token,currency:"NGN",amountMinor:2000,payee:r.payee,pin:"4829"},other).catch(()=>null);
    expect(data).toBeNull();
    const payer=randomUUID();
    await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Payer',5,'verified',$3)",[payer,payer+"@example.invalid",payer.slice(0,8)]);
    await setPin(payer,"4829");
    const settled=await run({action,token:r.token,currency:"NGN",amountMinor:2000,payee:r.payee,pin:"4829"},payer);
    await settleRequest(settled.reference);
    expect(await balance("NGN",other)).toBe(2000);
   }else await run({action,id:r.id,token:r.token},action==="revoke"?other:user);
   await expect(openRequest(r.token)).rejects.toThrow("available");
  }
 });
 it("matches NGN bank and provider lines and applies one linked late return",async()=>{
  const start=(await query("SELECT date_trunc('milliseconds',clock_timestamp()) AS t")).rows[0].t;
  const {txnId}=await (await beginFunding(user,15000,randomUUID())).json();
  await complete(new NextRequest("https://fixture.invalid",{method:"POST",body:JSON.stringify({action:"approve",reference:txnId})}));
  const end=(await query("SELECT clock_timestamp()+interval '1 millisecond' AS t")).rows[0].t;
  const line={reference:txnId,gross:15000,net:15000,fee:0,currency:"NGN",occurredAt:start.getTime()};
  await stageClose({provider:"paystack",start,end,providerLines:[line],bankLines:[line]});
  await runCloses();
  expect((await query("SELECT matched FROM money_close_batches WHERE starts_at=$1",[start])).rows[0].matched).toBe(true);
  expect((await closePersonalInflows("paystack",start,end,[line],[])).exceptions[0].reason).toBe("missing_bank");
  const proof={provider:"paystack",reference:txnId,eventId:randomUUID(),owner:user,currency:"NGN",net:15000};
  const before=await balance("NGN");
  await Promise.all([returnDeposit(proof),returnDeposit(proof)]);
  expect(await balance("NGN")).toBe(before-15000);
  expect(await statement(user)).toContain("return,NGN,-15000");
 });
});
