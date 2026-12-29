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
 // Allow the serial settlement and correction checks to finish before the
 // next case uses this same wallet on slower isolated PostgreSQL fixtures.
 it("reserves 20 rows and retries only the one verified rejection",async()=>{
  const csv=[header,...Array.from({length:20},(_,i)=>[i+1,vendor,"NGN","100.00","Pay"+i].join(","))].join("\n");
  const {total}=parsePayroll(csv,[vendor]);
  const {id}=await send({action:"batch",memo:"Approved synthetic roster",kind:"payroll",csv,total,evidence:"Payroll-1"});
  const version=(await desk(s)).runs[0].version;
  const vote={action:"approve",id,version,reason:"Reviewed file"};
  const second={company:randomUUID(),actor:reviewer};
  await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES($1,$2,'Second Agency','sme','verified')",[second.company,viewer]);
  await expect(desk(second)).rejects.toThrow();
  for(const cmd of [vote,{action:"readMemo",id,version},{action:"export"}])await expect(send(cmd,second)).rejects.toThrow();
  await expect(send(vote)).rejects.toThrow();
  await expect(send(vote,r)).rejects.toThrow();
  await send({action:"limit",amount:total});
  await expect(send(vote,r)).rejects.toThrow("supporting document");
  await expect(send({action:"readMemo",id,version},{company,actor:viewer})).rejects.toThrow();
  expect((await send({action:"readMemo",id,version},r)).memo).toBe("Approved synthetic roster");
  await expect(query("UPDATE commerce_memos SET body='changed' WHERE run=$1",[id])).rejects.toThrow();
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
  const {operations}=await import("@/lib/admin/operations");
  const ids=[randomUUID(),randomUUID()];
  for(const who of ids){
   await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Fixture',5,'verified',$3)",[who,who+"@example.invalid",who.slice(0,8)]);
   await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'finance')",[who,who+"@example.invalid"]);
  }
  const correction=await operations(ids[0],{area:"finance",action:"correct",id:attempts[0].id,evidence:randomUUID(),reason:"Fee review"});
  const input={area:"finance",action:"postCorrection",id:"id" in correction?correction.id:null,reason:"Confirmed fee"};
  await expect(operations(ids[0],input)).rejects.toThrow();
  await Promise.all([operations(ids[1],input),operations(ids[1],input)]);
  expect(await getBalance(ngn)).toBe(10000000-total+5000);
 },30000);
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
 it("grants one sandbox invoice lookup key and denies another key and revoked access",async()=>{
  const {createApiKey,revokeApiKey}=await import("@/lib/business/apiKeyService");
  const {POST}=await import("@/app/api/v1/business/invoices/route");
  const k=await createApiKey(company,owner,"Fixture","sandbox"),other=await createApiKey(company,owner,"Other","sandbox");
  await expect(createApiKey(company,viewer,"Denied","sandbox")).rejects.toThrow();
  await expect(createApiKey(company,owner,"Denied","live")).rejects.toThrow();
  expect(await revokeApiKey(k.id,company,reviewer)).toBe(false);
  expect(await revokeApiKey(k.id,randomUUID(),owner)).toBe(false);
  const {POST:validate}=await import("@/app/api/v1/business/distributions/route");
  const {NextRequest}=await import("next/server");
  vi.stubEnv("SESSION_SECRET",randomUUID());
  try{
   const request=(item:unknown)=>validate(new NextRequest("https://fixture.invalid/api/v1/business/distributions",
    {method:"POST",headers:{authorization:"Bearer "+k.key},body:JSON.stringify({purpose:"Fixture",items:[item]})}));
   const item={serviceType:"airtime",network:"mtn",phone:"00000000000",amountMinor:5000};
   const before=await getBalance(ngn);
   expect(await (await request(item)).json()).toMatchObject({sandbox:true,accepted:1});
   expect((await request(null)).status).toBe(400);
   expect((await request({...item,amountMinor:1.2})).status).toBe(400);
   expect((await request({...item,workspace:randomUUID()})).status).toBe(400);
   expect(await getBalance(ngn)).toBe(before);
  }finally{vi.unstubAllEnvs();}
  await issue("API-001");
  const lookup=(key:string)=>POST(new Request("https://fixture.invalid/api/v1/business/invoices",{method:"POST",headers:{authorization:"Bearer "+key},body:JSON.stringify({reference:"API-001"})}));
  await send({action:"grant",key:k.id});
  expect((await lookup(k.key)).status).toBe(503);
  await query("UPDATE service_controls SET mode='internal' WHERE service='invoice_api'");
  try{
   expect((await lookup(other.key)).status).toBe(503);
   const response=await lookup(k.key);
   expect(response.status).toBe(200);
   expect(await response.json()).toMatchObject({reference:"API-001",currency:"USD",state:"issued"});
   await revokeApiKey(k.id,company,owner);
   expect((await lookup(k.key)).status).toBe(503);
  }finally{await query("UPDATE service_controls SET mode='off' WHERE service='invoice_api'");}
 });
 it("rejects stale beneficiary details, revoked reviewers and insufficient cash",async()=>{
  const csv=header+"\nabc,"+vendor+",NGN,100.00,Contract01";
  await expect(send({action:"batch",memo:"Approved synthetic roster",csv:header+"\nlarge,"+vendor+",NGN,500000.00,Large",total:50005000,kind:"contractors",evidence:"Lab"})).rejects.toThrow("available");
  const {id}=await send({action:"batch",memo:"Approved synthetic roster",csv,total:15000,kind:"contractors",evidence:"Lab"});
  const version=(await desk(s)).runs.find(x=>x.id===id)!.version;
  await send({action:"readMemo",id,version},r);
  const before=await getBalance(ngn);
  const admins=[randomUUID(),randomUUID()];
  for(const staff of admins)await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'super_admin')",[staff,staff+"@example.invalid"]);
  await query("INSERT INTO ops_policies(company,service,route,cohort,version,ceiling,fee,enabled,notice,maker,checker,state) VALUES($1,'payroll','NGN-fixture','internal',1,500000,6000,true,'Lab',$2,$3,'approved')",[company,...admins]);
  await expect(send({action:"approve",id,version,reason:"Check"},r)).rejects.toThrow("Programme changed");
  expect(await getBalance(ngn)).toBe(before);
  await query("UPDATE business_vendors SET name='Updated' WHERE id=$1",[vendor]);
  const next=await send({action:"batch",memo:"Updated synthetic roster",csv:csv.replace("Contract01","Contract02"),total:16000,kind:"contractors",evidence:"Lab"});
  const revised=(await desk(s)).runs.find(x=>x.id===next.id)!.version;
  await send({action:"readMemo",id:next.id,version:revised},r);
  await query("UPDATE business_vendors SET name='Changed again' WHERE id=$1",[vendor]);
  await expect(send({action:"approve",id:next.id,version:revised,reason:"Check"},r)).rejects.toThrow("Recipient changed");
  await query("UPDATE business_team_members SET status='removed' WHERE business_account_id=$1 AND user_id=$2",[company,reviewer]);
  await expect(send({action:"approve",id:next.id,version:revised,reason:"Check"},r)).rejects.toThrow();
  expect(await getBalance(ngn)).toBe(before);
 });
 it("selects one payroll row, charges once, invalidates changed vendor terms and separates provider status",async()=>{
  await query("UPDATE business_team_members SET status='active' WHERE business_account_id=$1 AND user_id=$2",[company,reviewer]);
  await query("UPDATE business_vendors SET name='Atlas',account_number_last4='1082' WHERE id=$1",[vendor]);
  const admins=[randomUUID(),randomUUID()];
  for(const id of admins)await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'super_admin')",[id,id+"@example.invalid"]);
  await query("INSERT INTO ops_policies(company,service,route,cohort,version,ceiling,fee,enabled,notice,maker,checker,state) VALUES($1,'payroll','NGN-fixture','internal',2,30000000,10000,true,'Lab',$2,$3,'approved')",[company,...admins]);
  await postJournal({description:"Lab top up",journalType:"funding",entries:[{accountId:ngn,currency:"NGN",amountMinor:20000000},{accountId:await getPlatformAccount("NGN","gateway"),currency:"NGN",amountMinor:-20000000}]});
  await send({action:"limit",amount:20000000});
  for(const [kind,principal,ref] of [["contractors",4500000,"Atlas02"],["payroll",12200000,"PayE101"]] as const){
   const before=Number(await getBalance(ngn));
   if(kind==="payroll")await query("UPDATE business_vendors SET account_number_last4='6720' WHERE id=$1",[vendor]);
   const roster=Array.from({length:20},(_,i)=>[i+1,vendor,"NGN",(principal/100).toFixed(2),ref+i].join(","));
   const csv=[header,roster[0]].join("\n");
   const {id}=await send({action:"batch",kind,csv,total:principal+10000,memo:"Supporting test document",evidence:ref});
   const version=(await desk(s)).runs.find(x=>x.id===id)!.version;
   const vote={action:"approve",id,version,reason:"Recipient and fee verified"};
   await send({action:"readMemo",id,version},r);
   await expect(send({...vote,version:"stale"},r)).rejects.toThrow();
   await expect(send(vote,s)).rejects.toThrow();
   expect(Number(await getBalance(ngn))).toBe(before);
   const key=randomUUID();
   if(kind==="payroll"){
    vi.stubEnv("BUSINESS_BOOKS","true");
    try{
     const {operations}=await import("@/lib/admin/operations");
     const admin=randomUUID();
     await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'super_admin')",[admin,reviewer+"@example.invalid"]);
     const input={...vote,company,area:"finance",action:"approvePayroll",key,pin:"4219"};
     const view=await operations(admin,{area:"finance",action:"view"});
     expect(view).toMatchObject({payroll:[{id,total:"12210000",payments:[{last:"6720"}]}]});
     await expect(operations(admin,{...input,reason:""})).rejects.toThrow();
     expect(await operations(admin,{...input,action:"reviewPayroll",key:randomUUID()})).toMatchObject({memo:"Supporting test document"});
     await operations(admin,input);
     expect(await operations(admin,input)).toMatchObject({replay:true});
    }finally{vi.unstubAllEnvs();}
   }else{await send(vote,r,key);await send(vote,r,key);}
   const {rows}=await query("SELECT a.id,a.state,r.amount,r.fee,r.reference FROM commerce_attempts a JOIN commerce_rows r USING(run,row_id) WHERE a.run=$1",[id]);
   expect(rows).toHaveLength(1);
   expect(Number(rows[0].fee)).toBe(10000);
   expect(rows[0].state).not.toBe("paid");
   expect(Number(await getBalance(ngn))).toBe(before-principal-10000);
   await report(rows[0].id,company,rows[0].reference,principal+10000,"paid");
   await report(rows[0].id,company,rows[0].reference,principal+10000,"paid");
   expect(Number(await getBalance(ngn))).toBe(before-principal-10000);
  }
 });
});
