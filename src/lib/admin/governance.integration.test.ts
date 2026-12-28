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
