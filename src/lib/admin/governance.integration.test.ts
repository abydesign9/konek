import {randomUUID} from "node:crypto";
import {describe,it,beforeAll,expect} from "vitest";
import {query,withTransaction} from "@/lib/db";
import {operations} from "./operations";
import {gate} from "@/lib/commerce/access";
import {command,desk} from "@/lib/commerce/service";
const company=randomUUID(),actor=randomUUID(),checker=randomUUID(),maker=randomUUID(),support=randomUUID();
const op=(admin:string,area:string,action:string,fields:Record<string,unknown>={})=>operations(admin,{company,action,area,reason:"Lab review",evidence:randomUUID(),...fields});
const check=(service:string)=>withTransaction(c=>gate(c,company,service));
describe.skipIf(!process.env.DATABASE_URL)("risk, policy and reporting",()=>{
 beforeAll(async()=>{
  if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok)throw Error("Lab only");
  for(const id of [actor,maker,checker,support]){
   const email=id+"@example.invalid";
   await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Lab',5,'verified',$3)",[id,email,id.slice(0,8)]);
   if(id!==actor)await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,$3)",[id,email,id===support?"support":"super_admin"]);
  }
  await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES($1,$2,'Lab Agency','sme','verified')",[company,actor]);
 });
 it("keeps holds effective past review, limits scope, rejects self-release and preserves history",async()=>{
  const input={category:"sanctions",restriction:"payroll",hours:1};
  await expect(op(support,"risk","restrict",input)).rejects.toThrow();
  const result=await op(maker,"risk","restrict",input);
  const id="id" in result?result.id:null;
  await query("UPDATE ops_restrictions SET review_at=now()-interval '1 day' WHERE id=$1",[id]);
  await expect(check("payroll")).rejects.toThrow("paused");
  await check("invoices");
  expect((await desk({actor,company})).name).toBe("Lab Agency");
  await expect(op(maker,"risk","releaseHold",{id})).rejects.toThrow();
  await op(checker,"risk","releaseHold",{id});await check("payroll");
 });
 it("rejects production cohorts, stale approvals and excess amounts and displays approved terms",async()=>{
  const input={service:"invoices",cohort:"internal",fee:0,enabled:true,ceiling:10000,notice:"Agency test only",base:0};
  await expect(op(maker,"controls","proposePolicy",{...input,cohort:"public"})).rejects.toThrow();
  const result=await op(maker,"controls","proposePolicy",input);
  const id="id" in result?result.id:null;
  await expect(op(maker,"controls","approvePolicy",{id,version:1})).rejects.toThrow();
  await expect(op(checker,"controls","approvePolicy",{id,version:2})).rejects.toThrow();
  await op(checker,"controls","approvePolicy",{id,version:1});
  await expect(op(maker,"controls","proposePolicy",input)).rejects.toThrow("Refresh");
  expect((await desk({company,actor})).billing.notice).toBe(input.notice);
  await expect(command({company,actor},{action:"draft",currency:"USD",due:new Date(Date.now()+86400000).toISOString(),reference:"Lab",lines:[{name:"Design",unit:10001,quantity:1}],discount:0,tax:0},randomUUID())).rejects.toThrow("limit");
 });
 it("keeps the existing terms up to a scheduled boundary, rejects overlaps and restores by revision",async()=>{
  const input={service:"payroll",cohort:"internal",fee:5000,minimum:5000,enabled:true,ceiling:25000000,notice:"Lab schedule",base:0};
  const propose=(args:object)=>op(maker,"controls","proposePolicy",{...input,...args});
  const publish=async(v:number,args:object)=>{
   const p=await propose(args);
   if(!("id" in p))throw Error();
   await op(checker,"controls","approvePolicy",{id:p.id,version:v});
  };
  for(let i=1;i<=5;i++)await publish(i,{base:i-1});
  await expect(propose({base:5,fee:4900})).rejects.toThrow("minimum");
  const previous=(await desk({company,actor})).payroll;
  const effective=new Date(Math.ceil((Date.now()+300000)/60000)*60000).toISOString();
  await publish(6,{base:5,fee:10000,effective});
  expect((await desk({company,actor})).payroll).toEqual(previous);
  await expect(propose({base:5})).rejects.toThrow("future");
  const {policy}=await import("@/lib/commerce/policy");
  expect(await withTransaction(c=>policy(c,company,"payroll",effective))).toMatchObject({version:6,fee:10000});
  expect(previous).toMatchObject({version:5,fee:5000});
  // A second tenant exercises restoration after activation without altering the clock or rewriting history.
  const other=randomUUID();
  await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES($1,$2,'Second','sme','verified')",[other,support]);
  for(let i=1;i<=6;i++)await publish(i,{company:other,base:i-1,fee:i===6?10000:5000});
  expect(await withTransaction(c=>policy(c,other,"payroll"))).toMatchObject({version:6,fee:10000});
  await publish(7,{company:other,base:6,fee:previous.fee});
  expect(await withTransaction(c=>policy(c,other,"payroll"))).toMatchObject({version:7,fee:5000});
  expect(Number((await query("SELECT fee FROM ops_policies WHERE company=$1 AND version=6",[other])).rows[0].fee)).toBe(10000);
 });
 it("calculates net only from matching reports and records routing requests without switching",async()=>{
  const txn=randomUUID(),route="fixture-"+txn;
  await query("INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor,fee_minor,vendor) VALUES($1,$2,$3,'data','delivered','NGN',10000,800,$4)",[txn,actor,txn,route]);
  const report=async()=>{
   const data=await op(maker,"finance","view",{route});
   if(!("metrics" in data))throw Error("No report");
   return data.metrics[0];
  };
  expect((await report()).net_contribution).toBeNull();
  await query("INSERT INTO ops_report_lines(txn,route,currency,amount,cost,loss) VALUES($1,$2,'USD',10000,250,50)",[txn,route]);
  expect((await report()).net_contribution).toBeNull();
  await query("UPDATE ops_report_lines SET currency='NGN' WHERE txn=$1",[txn]);
  expect((await report()).net_contribution).toBeNull();
  await query("UPDATE ops_report_lines SET tax_minor=0,pass_minor=0 WHERE txn=$1",[txn]);
  expect((await report()).net_contribution).toBe("500");
  await query("INSERT INTO ops_route_reports VALUES($1,'NGN',now(),100000,500000,now(),false,now()+interval '30 days')",[route]);
  await op(maker,"partners","requestRoute",{route,kind:"alternative"});
  const result=await op(maker,"partners","view");
  if(!("feeds" in result))throw Error("No feed");
  expect(result.feeds.some((x:{route:string;report_state:string})=>x.route===route&&x.report_state==="current")).toBe(true);
  expect(result.requests.some((x:{route:string;state:string})=>x.route===route&&x.state==="open")).toBe(true);
 });
});
