import {randomUUID} from "node:crypto";
import {beforeAll,it,expect,describe,vi} from "vitest";
import {query} from "@/lib/db";
import {setPin} from "@/lib/auth/pin";
import {getBusinessWalletAccount,getPlatformAccount} from "@/lib/ledger/accounts";
import {getBalance} from "@/lib/ledger/balance";
import {postJournal} from "@/lib/ledger/postJournal";
import {command,desk,checkout,report,notices} from "./service";
import {agent} from "./agent";
import {education} from "@/lib/education/service";
import {header,parsePayroll} from "./rules";
const company=randomUUID(),owner=randomUUID(),reviewer=randomUUID(),viewer=randomUUID(),vendor=randomUUID();
const s={actor:owner,company},r={actor:reviewer,company};
const send=(b:Record<string,unknown>,scope=s,key:string=randomUUID())=>command(scope,{...b,pin:"4219"},key);
let ngn:string,usd:string;
const draft=(ref:string)=>send({action:"draft",currency:"USD",reference:ref,lines:[{name:"Design",quantity:2,unit:5000}],tax:500,discount:500,due:new Date(Date.now()+86400000).toISOString()});
async function issue(ref:string){
 const {id}=await draft(ref);
 const version=(await desk(s)).invoices.find(i=>i.id===id)!.version;
 return {id,version,token:(await send({action:"issue",id,version})).token!};
}
describe.skipIf(!process.env.DATABASE_URL)("commerce",()=>{
 beforeAll(async()=>{
  if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok)throw Error("Lab only");
  for(const id of [owner,reviewer,viewer]){
   await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Test',5,'verified',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
   await setPin(id,"4219");
  }
  await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES($1,$2,'Lab Agency','sme','verified')",[company,owner]);
  await query("INSERT INTO business_team_members(business_account_id,user_id,role,invited_by) VALUES($1,$2,'approver',$3),($1,$4,'finance_viewer',$3)",[company,reviewer,owner,viewer]);
  await query("INSERT INTO business_vendors(id,business_account_id,created_by,name,bank_code,bank_name,account_name,account_number_encrypted,account_number_last4) VALUES($1,$2,$3,'Lab','000','Lab','Test','{}','0123')",[vendor,company,owner]);
  ngn=await getBusinessWalletAccount(company,"NGN");usd=await getBusinessWalletAccount(company,"USD");
  await postJournal({description:"Payroll fixture",journalType:"funding",entries:[{accountId:ngn,currency:"NGN",amountMinor:10000000},{accountId:await getPlatformAccount("NGN","gateway"),currency:"NGN",amountMinor:-10000000}]});
 });
 it("locks the issued version and posts partial and duplicate guest payments exactly once",async()=>{
  const {id,version,token}=await issue("USD-1");
  expect(await checkout(token)).toMatchObject({payee:"Lab Agency",total:"10000"});
  await expect(query("UPDATE commerce_invoices SET tax=1 WHERE id=$1",[id])).rejects.toThrow();
  const p={key:randomUUID(),version,amount:3000};
  const [a,b]=await Promise.all([checkout(token,p),checkout(token,p)]);
  expect(a).toEqual(b);expect(await getBalance(usd)).toBe(3000);
  await expect(checkout(token,{...p,amount:4000})).rejects.toThrow();
  await checkout(token,{...p,amount:7000,key:randomUUID()});
  await expect(checkout(token,{...p,key:randomUUID()})).rejects.toThrow();
  expect(await getBalance(usd)).toBe(10000);
  await notices();
  expect((await query("SELECT next_notice FROM commerce_invoices WHERE id=$1",[id])).rows[0].next_notice).toBeNull();
 });
 it("blocks overpayment, stale links, wrong companies and finance viewer initiation",async()=>{
  const {id,token,version}=await issue("USD-2");
  await expect(send({action:"cancel",id,version},{company,actor:viewer})).rejects.toThrow();
  await expect(desk({...s,company:randomUUID()})).rejects.toThrow();
  const updated=await send({action:"rotate",id,version});
  await expect(checkout(token)).rejects.toThrow();
  expect(await checkout(updated.token!,{amount:12000,version,key:randomUUID()})).toMatchObject({outcome:"review"});
  expect(await getBalance(usd)).toBe(10000);
 });
 it("reserves 20 rows and retries only the one verified rejection",async()=>{
  const csv=[header,...Array.from({length:20},(_,i)=>[i+1,vendor,"NGN","100.00","Pay"+i].join(","))].join("\n");
  const {total}=parsePayroll(csv,[vendor]);
  const {id}=await send({action:"batch",kind:"payroll",csv,total,evidence:"Payroll-1"});
  const version=(await desk(s)).runs[0].version;
  const vote={action:"approve",id,version,reason:"Reviewed file"};
  await expect(send(vote)).rejects.toThrow();
  await expect(send(vote,r)).rejects.toThrow();
  await send({action:"limit",amount:total});
  await expect(send({...vote,version:"edited"},r)).rejects.toThrow();
  await send(vote,r);
  const attempts=(await query("SELECT a.id,row_id,reference FROM commerce_attempts a JOIN commerce_rows USING(run,row_id) WHERE run=$1 ORDER BY row_id::int",[id])).rows;
  expect(attempts).toHaveLength(20);
  for(const [i,a] of attempts.slice(0,19).entries())await report(a.id,company,a.reference,15000,i===18?"failed":"paid");
  await report(attempts[0].id,company,"Pay0",15000,"paid");
  const retry=(i:number)=>send({...vote,action:"retry",row:attempts[i].row_id,attempt:attempts[i].id},r);
  await expect(retry(0)).rejects.toThrow();
  await expect(retry(19)).rejects.toThrow();
  await retry(18);await expect(retry(18)).rejects.toThrow();
  expect((await query("SELECT 1 FROM commerce_attempts WHERE run=$1",[id])).rowCount).toBe(21);
  expect(await getBalance(ngn)).toBe(10000000-total);
  await report(attempts[19].id,company,"Pay19",15000,"paid");
  expect(await getBalance(ngn)).toBe(10000000-total);
 });
 it("limits agent responses to consented invoice status and honours revocation",async()=>{
  const {id}=await education(viewer,{action:"create",school:"north",purpose:"Tuition",reference:"LAB-5000",currency:"GBP",total:500000},randomUUID());
  await expect(agent(s,id)).rejects.toThrow();
  await query("UPDATE service_controls SET mode='internal' WHERE service='education_agents'");
  try{
   vi.stubEnv("KONEK_AGENT_CONTRACT_FIXTURE","true");vi.stubEnv("KONEK_AGENT_DEMAND_FIXTURE","true");
   expect(await agent(s,id)).toEqual({pending:true});
   await education(viewer,{action:"agentAllow",company,id},randomUUID());
   expect(await agent(s,id)).toEqual({allocation_recorded:false,path:"/education"});
   await education(viewer,{action:"agentRevoke",company,id},randomUUID());
   expect(await agent(s,id)).toEqual({pending:true});
  }finally{vi.unstubAllEnvs();await query("UPDATE service_controls SET mode='off' WHERE service='education_agents'");}
 });
});
