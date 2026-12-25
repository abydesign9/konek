import {randomUUID} from "node:crypto";
import {beforeAll,afterEach,describe,it,expect,vi} from "vitest";
import {query} from "@/lib/db";
import {setPin} from "@/lib/auth/pin";
import {getOrCreateAccount} from "@/lib/ledger/accounts";
import {getBalance} from "@/lib/ledger/balance";
import {postJournal} from "@/lib/ledger/postJournal";
import {cardCases} from "./finance";
import {overview} from "./overview";
import {command,reconcileCard} from "./lifecycle";
import {applyCardEvidence,type CardEvidence} from "./events";
import type {Body,Scope} from "./programme";
const actor=randomUUID(),staff=randomUUID(),business=randomUUID();
const me={actor},co={actor,business},employee={actor:staff,business};
const run=(body:Body,s:Scope=me,key:string=randomUUID())=>command(s,{pin:"4829",...body},key);
const read=async(id:string,s:Scope=me)=>(await overview(s)).cards.find(x=>x.id===id)!;
const issue=async(s:Scope=me,form="virtual",currency="USD")=>{
 const product=(await overview(s)).products.find(p=>p.form===form&&p.currency===currency&&!p.linked)!;
 return {action:"issue",holder:s.business?staff:actor,product:product.id,price:product.price,single:10000,monthly:20000,categories:["online"],address:"lab-address-1"};
};
async function settle(body:Body,s:Scope=me){
 const result=await run(body,s);
 await reconcileCard(result.instruction);
 return result.cardId;
}
const payment=(id:string,amount=1000):CardEvidence=>({eventId:randomUUID(),reference:randomUUID(),card:id,owner:actor,currency:"USD",generation:1,action:"authorize",category:"online",authenticated:true,amount});
let wallet:string,company:string;
describe.skipIf(!process.env.DATABASE_URL)("managed cards",()=>{
 beforeAll(async()=>{
  if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok)throw Error("Lab only");
  for(const id of [actor,staff]){
   await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Fixture',5,'verified',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
   await setPin(id,"4829");
  }
  await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES($1,$2,'Test','sme','verified')",[business,actor]);
  await query("INSERT INTO business_team_members(business_account_id,user_id,role,invited_by) VALUES($1,$2,'viewer',$3)",[business,staff,actor]);
  wallet=await getOrCreateAccount("user",actor,"USD","wallet");
  company=await getOrCreateAccount("business",business,"USD","wallet");
  const gateway=await getOrCreateAccount("platform",null,"USD","gateway");
  await postJournal({description:"Card fixture",journalType:"funding",entries:[{accountId:gateway,amountMinor:-200000,currency:"USD"},
    {accountId:wallet,amountMinor:100000,currency:"USD"},{accountId:company,amountMinor:100000,currency:"USD"}]});
 });
 afterEach(()=>{vi.unstubAllEnvs();});
 it("binds price and request, protects pending cards and releases rejected issuance once",async()=>{
  const before=await getBalance(wallet),b=await issue(),key=randomUUID();
  await expect(run({...b,price:"changed"})).rejects.toThrow("Pricing");
  const [one,two]=await Promise.all([run(b,me,key),run(b,me,key)]);
  expect(one).toEqual(two);
  await expect(run({...b,single:9000},me,key)).rejects.toThrow("changed");
  expect(await getBalance(wallet)).toBe(before-300);
  await expect(run({action:"review",id:one.cardId})).rejects.toThrow("unavailable");
  await query("UPDATE card_lab_results SET outcome='rejected' WHERE instruction=$1",[one.instruction]);
  await Promise.all([reconcileCard(one.instruction),reconcileCard(one.instruction)]);
  expect(await getBalance(wallet)).toBe(before);
  expect((await read(one.cardId)).state).toBe("rejected");
 });
 it("reserves one load on lost acknowledgement and reconciles the original instruction",async()=>{
  const id=await settle(await issue());
  const before=await getBalance(wallet),b={id,action:"load",amount:10000,total:10100};
  const r=await run(b);
  await query("UPDATE card_lab_results SET currency='NGN' WHERE instruction=$1",[r.instruction]);
  await reconcileCard(r.instruction);
  expect((await read(id)).available).toBe("0");
  await expect(run(b)).rejects.toThrow("pending");
  await query("UPDATE card_lab_results SET currency='USD' WHERE instruction=$1",[r.instruction]);
  await Promise.all([reconcileCard(r.instruction),reconcileCard(r.instruction)]);
  expect((await read(id)).available).toBe("10000");
  expect(await getBalance(wallet)).toBe(before-10100);
  await expect(run({id,action:"review",pin:"1111"})).rejects.toThrow();
  expect(await run({id,action:"review"})).toMatchObject({state:"masked"});
  expect(JSON.stringify(await read(id))).not.toMatch(/provider_card_id|cvv|pan"|pin_hash/);
 });
 it("deduplicates holds and partial captures, releases the exact remainder and services late refunds",async()=>{
  const id=await settle(await issue());
  await settle({id,action:"load",amount:5000,total:5100});
  const e=payment(id,3000);
  await Promise.all([applyCardEvidence(e),applyCardEvidence(e)]);
  expect(await read(id)).toMatchObject({held:"3000",available:"2000"});
  await expect(run({id,action:"close"})).rejects.toThrow("pending");
  const capture={...e,eventId:randomUUID(),action:"capture" as const,amount:2000};
  await applyCardEvidence(capture);
  await expect(applyCardEvidence({...capture,amount:1000})).rejects.toThrow("Conflicting");
  const reverse={...e,eventId:randomUUID(),action:"reverse" as const,amount:1000};
  await Promise.all([applyCardEvidence(reverse),applyCardEvidence(reverse)]);
  expect(await read(id)).toMatchObject({available:"3000",held:"0"});
  await applyCardEvidence({...capture,eventId:randomUUID(),action:"refund_pending",amount:500});
  await expect(run({id,action:"close"})).rejects.toThrow("pending");
  await applyCardEvidence({...capture,eventId:randomUUID(),action:"refund",amount:500});
  const before=await getBalance(wallet);
  await settle({id,action:"close"});
  expect(await getBalance(wallet)).toBe(before+3500);
  await applyCardEvidence({...capture,eventId:randomUUID(),action:"refund",amount:500});
  expect(await getBalance(wallet)).toBe(before+4000);
  const closed=await read(id);
  expect(closed.state).toBe("terminated");
  await run({action:"dispute",id,purchase:closed.purchases[0].id,reason:"duplicate"});
  expect((await read(id)).purchases[0].disputed).toBe(true);
  const win={...capture,eventId:randomUUID(),action:"dispute_won" as const,amount:1000};
  await Promise.all([applyCardEvidence(win),applyCardEvidence(win)]);
  expect(await getBalance(wallet)).toBe(before+5000);
  await expect(applyCardEvidence({...capture,eventId:randomUUID(),action:"refund",amount:1000})).rejects.toThrow("exceeds");
 });
 it("enforces category, authentication, limits and separate foreign and decline fee entries",async()=>{
  const id=await settle(await issue());
  await settle({id,action:"load",amount:10000,total:10100});
  for(const extra of [{category:"travel"},{authenticated:false},{amount:11000}])expect(await applyCardEvidence({...payment(id),...extra})).toBe("declined");
  await applyCardEvidence({...payment(id),action:"decline"});
  await applyCardEvidence({...payment(id),foreign:true});
  expect((await read(id)).available).toBe("8875");
  expect((await read(id)).history.map((x:{action:string})=>x.action)).toEqual(expect.arrayContaining(["foreign_merchant_fee","decline_fee","repeated_declines_freeze_available"]));
 });
 it("respects catalogue suspension on existing cards and protects finance cases",async()=>{
  const b=await issue(),id=await settle(b);
  expect(await cardCases(actor)).toBeNull();
  await query("UPDATE card_products SET active=false WHERE id=$1",[b.product]);
  try{
   expect((await read(id)).enabled).toBe(false);
   await expect(run({action:"load",id,amount:500,total:600})).rejects.toThrow("unavailable");
   await expect(applyCardEvidence(payment(id))).rejects.toThrow("blocked");
   await settle({id,action:"freeze"});
   expect((await read(id)).blocked).toBe(true);
  }finally{await query("UPDATE card_products SET active=true WHERE id=$1",[b.product]);}
 });
 it("blocks locally during outage and prevents lost cards from unfreezing",async()=>{
  const id=await settle(await issue());
  vi.stubEnv("KONEK_PROVIDER_DISABLED","true");
  await expect(run({action:"load",id,amount:500,total:600})).rejects.toThrow("unavailable");
  const r=await run({id,action:"lost"});
  await reconcileCard(r.instruction);vi.unstubAllEnvs();
  await expect(applyCardEvidence(payment(id))).rejects.toThrow("blocked");
  expect((await read(id)).pending[0].state).toBe("unknown");
  await query("INSERT INTO card_lab_results SELECT id,profile,'USD',generation,action,amount,fee,'confirmed' FROM card_instructions WHERE id=$1",[r.instruction]);
  await reconcileCard(r.instruction);
  await expect(run({id,action:"unfreeze"})).rejects.toThrow("Replace");
  await settle({id,action:"replace"});
  await expect(applyCardEvidence(payment(id))).rejects.toThrow("blocked");
 });
 it("gates domestic cards independently and expires spending without blocking history",async()=>{
  const b=await issue(me,"virtual","NGN");
  vi.stubEnv("KONEK_CARD_PERSONAL_VIRTUAL_NGN_DISABLED","true");
  await expect(run(b)).rejects.toThrow("unavailable");
  expect((await overview(me)).products.some(x=>x.currency==="USD")).toBe(true);
  vi.unstubAllEnvs();
  const domestic=await getOrCreateAccount("user",actor,"NGN","wallet");
  const gateway=await getOrCreateAccount("platform",null,"NGN","gateway");
  await postJournal({description:"Domestic test",journalType:"funding",entries:[{accountId:gateway,amountMinor:-150000,currency:"NGN"},{accountId:domestic,amountMinor:150000,currency:"NGN"}]});
  const usd=await getBalance(wallet);
  const id=await settle(b);
  await settle({action:"load",id,amount:10000,total:10000});
  expect(await getBalance(domestic)).toBe(40000);
  expect(await getBalance(wallet)).toBe(usd);
  await query("UPDATE card_profiles SET expires_at=now() WHERE id=$1",[id]);
  expect((await read(id)).state).toBe("expired");
  await expect(applyCardEvidence({...payment(id),currency:"NGN"})).rejects.toThrow("blocked");
  await settle({id,action:"close"});
  expect(await getBalance(domestic)).toBe(50000);
 });
 it("rechecks limits, handles delayed clearing while frozen and releases rejected loads",async()=>{
  const id=await settle(await issue());
  const before=await getBalance(wallet);
  const r=await run({id,action:"load",amount:5000,total:5100});
  await query("UPDATE card_lab_results SET outcome='rejected' WHERE instruction=$1",[r.instruction]);
  await reconcileCard(r.instruction);
  expect(await getBalance(wallet)).toBe(before);
  await settle({id,action:"load",amount:5000,total:5100});
  await run({id,action:"controls",single:1400,monthly:1500,categories:["online"]});
  const e=payment(id);
  await applyCardEvidence(e);
  expect(await applyCardEvidence(payment(id))).toBe("declined");
  await settle({action:"freeze",id});
  await expect(applyCardEvidence(payment(id))).rejects.toThrow("blocked");
  await applyCardEvidence({...e,action:"capture",eventId:randomUUID()});
  await settle({action:"unfreeze",id});
  expect(await read(id)).toMatchObject({held:"0",state:"active",blocked:false});
 });
 it("isolates company funding, shipping, holder activation and removed staff",async()=>{
  const body=await issue(co,"physical"),before=await getBalance(wallet),org=await getBalance(company);
  await expect(run(body,employee)).rejects.toThrow("Owner");
  await expect(run({...body,address:null},co)).rejects.toThrow("address");
  const id=await settle(body,co);
  expect(await getBalance(company)).toBe(org-1000);
  expect(await getBalance(wallet)).toBe(before);
  expect((await read(id,employee)).shipping).toBe("dispatched");
  await expect(run({id,action:"activate"},employee)).rejects.toThrow("pending");
  await reconcileCard((await read(id,co)).pending[0].id);
  await expect(run({id,action:"activate"},co)).rejects.toThrow("Delivery");
  await settle({id,action:"activate"},employee);
  await settle({id,action:"load",amount:2000,total:2100},co);
  await expect(run({id,action:"review"},co)).rejects.toThrow("unavailable");
  await expect(run({id,action:"freeze"},me)).rejects.toThrow("unavailable");
  await query("UPDATE business_team_members SET status='removed' WHERE business_account_id=$1",[business]);
  await expect(overview(employee)).rejects.toThrow("Workspace");
  await expect(applyCardEvidence({...payment(id),owner:business})).rejects.toThrow("blocked");
  await settle({id,action:"close"},co);
  expect(await getBalance(company)).toBe(org-1100);
 });
});
