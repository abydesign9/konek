import {randomUUID} from "node:crypto";
import {beforeAll,afterEach,expect,it,describe,vi} from "vitest";
import {query} from "@/lib/db";
import {education,dashboard,preview} from "./service";
import {applyReport,remindSponsors,educationCases} from "./evidence";
import {schools} from "@/vendors/education/directory";
const parent=randomUUID(),sibling=randomUUID();
async function person(id:string=randomUUID()){
 await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Fixture',5,'verified',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
 return id;
}
const act=(actor:string,action:string,id:string,extra:Record<string,unknown>={},key:string=randomUUID())=>education(actor,{action,id,...extra},key);
async function setup(school="north"){
 const student=await person();
 const {id}=await act(student,"create","",{school,purpose:"Tuition",reference:"LAB-5000",total:500000,currency:"GBP"});
 const invite=(payer:string,amount:number)=>act(student,"invite",id,{email:payer+"@example.invalid",amount,family:true});
 return {student,id,invite};
}
const method=schools[0].method;
async function pledge(id:string){
 await act(parent,"pledge",id);
 await act(parent,"quote",id,{method});
 const s=(await dashboard(parent)).incoming.find(x=>x.id===id)!;
 return {currency:"NGN",request:s.request_id,ngn:Number(s.exact_ngn),method};
}
describe.skipIf(!process.env.DATABASE_URL)("education",()=>{
 beforeAll(async()=>{
  if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok)throw Error("Lab only");
  await person(parent);await person(sibling);
 });
 afterEach(()=>{vi.unstubAllEnvs();});
 it("isolates the test lender switch, requires consent and withdraws a local referral",async()=>{
  const user=await person();
  await expect(act(user,"refer","")).rejects.toThrow();
  await query("UPDATE service_controls SET mode='internal' WHERE service='education_referrals' AND mode='off'");
  try{
   await expect(act(user,"refer","")).rejects.toThrow();
   vi.stubEnv("KONEK_EDUCATION_LEGAL_FIXTURE","true");vi.stubEnv("KONEK_EDUCATION_PARTNER_FIXTURE","true");
   await expect(act(user,"refer","")).rejects.toThrow();
   await act(user,"consent","",{agreed:true});await act(user,"refer","");
   expect((await dashboard(user)).referred).toBe(true);
   await act(user,"withdraw","");
   expect((await dashboard(user)).referred).toBe(false);
  }finally{await query("UPDATE service_controls SET mode='off' WHERE service='education_referrals' AND mode='internal'");}
 });
 it("binds an invitation retry to the original share without returning the token twice",async()=>{
  const {student,id}=await setup();
  const key=randomUUID(),body={email:parent+"@example.invalid",amount:200000};
  const a=await act(student,"invite",id,body,key);
  expect(a.token).toHaveLength(64);
  expect(await act(student,"invite",id,body,key)).toEqual({id:a.id,replay:true});
  await expect(act(student,"invite",id,{...body,amount:300000},key)).rejects.toThrow();
  expect((await dashboard(student)).items[0].shares).toHaveLength(1);
 });
 it("locks two shares, distinguishes promises, delivery and school allocation and returns to original payer",async()=>{
  const {student,invite}=await setup();
  const a=await invite(parent,300000),b=await invite(sibling,200000);
  await act(sibling,"pledge",b.id);
  const q=await pledge(a.id);
  const shares=(await dashboard(student)).items[0].shares;
  expect(shares.map((x:{state:string})=>x.state)).toEqual(["pledged","pledged"]);
  await expect(act(parent,"initiate",a.id,{...q,ngn:q.ngn-1})).rejects.toThrow("exact");
  await expect(act(sibling,"initiate",a.id,q)).rejects.toThrow();
  await act(parent,"initiate",a.id,q);
  await expect(act(parent,"initiate",a.id,q)).rejects.toThrow();
  const e={event:randomUUID(),request:q.request,school:"north",reference:"LAB-5000",payer:parent,amount:300000,ngn:q.ngn,stage:"received" as const,source:"provider" as const};
  await expect(applyReport({...e,stage:"delivered"})).rejects.toThrow("sequence");
  await Promise.all([applyReport(e),applyReport(e)]);
  await expect(applyReport({...e,amount:1})).rejects.toThrow("Conflicting");
  await applyReport({...e,event:randomUUID(),stage:"delivered"});
  expect((await dashboard(student)).items[0].shares.map((x:{state:string})=>x.state)).toEqual(["delivered","pledged"]);
  await expect(applyReport({...e,event:randomUUID(),stage:"allocated"})).rejects.toThrow();
  await applyReport({...e,event:randomUUID(),stage:"allocated",source:"school"});
  await expect(act(student,"refund",a.id)).rejects.toThrow();
  await act(parent,"refund",a.id);
  const refund=(await dashboard(parent)).incoming.find(x=>x.id===a.id)!.refund_id;
  const r={...e,event:randomUUID(),stage:"refund" as const,source:"school" as const,refund,returned:100000,fx:-200};
  await expect(applyReport({...r,payer:sibling})).rejects.toThrow();
  await applyReport(r);await applyReport(r);
  expect(Number((await dashboard(student)).items[0].shares[0].returned)).toBe(100000);
  await applyReport({...r,event:randomUUID(),returned:300000});
  await expect(applyReport({...r,event:randomUUID(),returned:300001})).rejects.toThrow();
 });
 it("rejects single-payer splits and concurrent over-allocation",async()=>{
  const single=await setup("vale");
  await expect(single.invite(parent,300000)).rejects.toThrow("single payer");
  await single.invite(parent,500000);
  const {invite}=await setup();
  const results=await Promise.allSettled([invite(parent,300000),invite(sibling,300000)]);
  expect(results.filter(x=>x.status==="fulfilled")).toHaveLength(1);
 });
 it("limits public visibility, revokes access and blocks future invitations",async()=>{
  const {student,invite}=await setup();
  const a=await invite(parent,100000);
  expect(Object.keys(JSON.parse(JSON.stringify(await preview(a.token!)))).sort()).toEqual(["amount","currency","expires","payee","state"]);
  await act(student,"revoke",a.id);
  await expect(preview(a.token!)).rejects.toThrow();
  expect((await dashboard(parent)).incoming.some(x=>x.id===a.id)).toBe(false);
  const b=await invite(parent,200000);
  await act(parent,"block",b.id);
  await expect(invite(parent,100000)).rejects.toThrow();
  await expect(preview(b.token!)).rejects.toThrow();
 });
 it("expires quotes and invitations, cancels reminders and supports decline",async()=>{
  const {invite}=await setup();
  const a=await invite(parent,200000);
  await act(parent,"remind",a.id);
  await query("UPDATE education_shares SET next_reminder=now()-interval '1 hour' WHERE id=$1",[a.id]);
  await remindSponsors();await remindSponsors();
  expect((await query("SELECT 1 FROM education_log WHERE subject=$1 AND action='reminder'",[a.id])).rowCount).toBe(1);
  await act(parent,"cancel",a.id);
  const q=await pledge(a.id);
  await query("UPDATE education_shares SET valid_until=now()-interval '1 hour' WHERE id=$1",[a.id]);
  await expect(act(parent,"initiate",a.id,q)).rejects.toThrow("expired");
  await act(parent,"decline",a.id);
  const b=await invite(parent,500000);
  await query("UPDATE education_shares SET expires=now()-interval '1 hour' WHERE id=$1",[b.id]);
  await expect(preview(b.token!)).rejects.toThrow();
  await expect(act(parent,"pledge",b.id)).rejects.toThrow();
  await invite(parent,500000);
 });
 it("rejects invented invoices, keeps consent revocable and blocks customer settlement",async()=>{
  const {student,id}=await setup();
  await expect(act(student,"create","",{school:"north",purpose:"Tuition",reference:"OTHER",total:500000,currency:"GBP"})).rejects.toThrow();
  await expect(act(student,"consent","")).rejects.toThrow();
  const key=randomUUID();
  await act(student,"consent","",{agreed:true},key);
  expect(await act(student,"consent","",{agreed:true},key)).toMatchObject({replay:true});
  await expect(act(student,"withdraw","",{},key)).rejects.toThrow();
  expect(await educationCases(student)).toEqual([]);
  vi.stubEnv("KONEK_EDUCATION_DISABLED","true");
  await expect(act(student,"invite",id,{self:true,amount:500000})).rejects.toThrow("paused");
  await act(student,"withdraw","");
  expect((await dashboard(student)).consent).toBe(false);
  await expect(act(student,"allocated",id)).rejects.toThrow();
 });
});
