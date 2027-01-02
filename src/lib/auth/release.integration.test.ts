import {GET as walletStatement} from "@/app/api/wallet/statement/route";
import { NextRequest } from "next/server";
import { POST as login } from "@/app/api/auth/login/route";
import { GET as read } from "@/app/api/support/[id]/route";
import { POST as reply } from "@/app/api/support/[id]/reply/route";
import { POST as answer } from "@/app/api/admin/support/[id]/reply/route";
import { GET as reports } from "@/app/api/business/reports/route";
import { GET as settings } from "@/app/api/settings/me/route";
import {inviteMember,removeMember} from "@/lib/business/teamService";
import {listWorkspaces,acceptInvitation} from "@/lib/business/workspaces";
import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { query } from "@/lib/db";
const jar=new Map<string,string>();
let portal="personal",workspace:string|null=null;
vi.mock("next/headers",()=>({
 headers:()=>({get:(name:string)=>name==="x-ravion-portal"?portal:name==="x-konek-workspace"?workspace:null}),
 cookies:()=>({set:(name:string,value:string)=>jar.set(name,value),get:(name:string)=>({value:jar.get(name)}),delete:(name:string)=>jar.delete(name)})
}));
function fixtureCode(secret:string){
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits=[...secret].map(char=>alphabet.indexOf(char).toString(2).padStart(5,"0")).join("");
  const seed=Buffer.from(bits.match(/.{8}/g)!.map(byte=>parseInt(byte,2)));
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const digest=createHmac("sha1",seed).update(counter).digest();
  return ((digest.readUInt32BE(digest[digest.length-1]&15)&0x7fffffff)%1000000).toString().padStart(6,"0");
}

import {randomBytes,createHmac} from "node:crypto";
import bcrypt from "bcryptjs";
import {POST as staffLogin} from "@/app/api/admin/login/route";
import {GET as business} from "@/app/api/business/me/route";
import {GET as inbox,POST as send} from "@/app/api/support/route";
import {GET as admin} from "@/app/api/admin/support/route";
import {sealStaff} from "@/lib/crypto/pii";
it.skipIf(!process.env.DATABASE_URL)("signed-in Personal, Business and MFA Admin support access",async()=>{
 const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok");
 expect(db.ok).toBe(true);
 vi.stubEnv("SESSION_SECRET",randomUUID());
 vi.stubEnv("ADMIN_SECRET",randomUUID());
 vi.stubEnv("PII_MASTER_KEY",randomBytes(32).toString("base64"));
 try{
 const password=randomUUID(),company=randomUUID(),staff=randomUUID(),owner=randomUUID(),person=randomUUID();
 const email=(id:string)=>id+"@example.invalid";
 for(const id of [staff,owner,person])await query("INSERT INTO users(id,email,full_name,password_hash,referral_code) VALUES($1,$2,'Test user',$3,$4)",[id,email(id),await bcrypt.hash(password,4),id.slice(0,8)]);
 await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,kyb_status,business_type) VALUES($1,$2,'Test Shop','verified','sme')",[company,owner]);
 await query("INSERT INTO admin_users(id,email,role) VALUES ($1,$2,'support')",[staff,email(staff)]);
 await query("INSERT INTO admin_factors(admin_id,seed_envelope) VALUES($1,$2)",[staff,sealStaff(Buffer.alloc(20).toString("base64"),"staff-factor:"+staff)]);
 const post=(body:object)=>new NextRequest("https://fixture.invalid/api/auth",{method:"POST",body:JSON.stringify(body)});
 expect((await login(post({email:email(person),password}))).status).toBe(200);
 expect((await inbox()).status).toBe(200);
 expect((await settings()).status).toBe(200);
 portal="business";
 expect((await business()).status).toBe(401);
 expect((await login(post({email:email(owner),password,product:"business"}))).status).toBe(200);
 expect((await (await business()).json()).business.id).toBe(company);
 const {id}=await (await send(post({subject:"Test request",body:"Synthetic ticket"}))).json();
 expect(id).toBeTruthy();
 expect((await (await inbox()).json()).messages.some((m:{id:string})=>m.id===id)).toBe(true);
 portal="personal";
 expect((await (await inbox()).json()).messages).toHaveLength(0);
 const ctx={params:Promise.resolve({id})};
 const message=post({body:"Wrong portal"});
 expect((await read(message,ctx)).status).toBe(404);
 expect((await reply(message,ctx)).status).toBe(404);
 await query("INSERT INTO raviion_personal.portal_accounts(user_id,product) VALUES ($1,'business')",[owner]);
 await query("INSERT INTO raviion_personal.legacy_personal_access(user_id) VALUES ($1)",[owner]);
 expect((await login(post({email:email(owner),password}))).status).toBe(200);
 expect((await read(post({}),ctx)).status).toBe(404);
 expect((await reply(post({body:"Same identity but wrong portal"}),ctx)).status).toBe(404);
 const personalId=(await (await send(post({subject:"Personal request",body:"Personal ticket"}))).json()).id;
 expect(personalId).toBeTruthy();
 await query("DELETE FROM raviion_personal.legacy_personal_access WHERE user_id=$1",[owner]);
 expect((await inbox()).status).toBe(401);
 const req=new NextRequest("https://fixture.invalid/api/admin/support");
 expect((await admin(req)).status).toBe(401);
 expect((await staffLogin(post({email:email(staff),password,code:fixtureCode("A".repeat(32))}))).status).toBe(200);
 expect((await (await admin(req)).json()).messages.some((m:{id:string})=>m.id===id)).toBe(true);

 // Staff authority cannot restore the revoked Personal entitlement.
 expect((await walletStatement(new NextRequest("https://fixture.invalid/api/wallet/statement"))).status).toBe(401);

 const queue=(source:string)=>admin(new NextRequest("https://fixture.invalid/api/admin/support?portal="+source+"&page=1"));
 expect((await queue("unknown")).status).toBe(400);
 for(const source of ["personal","business"]){
   const {messages}=await (await queue(source)).json();
   expect(messages.some((m:{id:string})=>m.id===(source==="business"?id:personalId))).toBe(true);
   expect(messages.every((m:{business_portal:boolean})=>m.business_portal===(source==="business"))).toBe(true);
 }
 expect((await answer(post({body:"Your case is under review"}),ctx)).status).toBe(200);
 portal="business";
 const response=await read(post({}),ctx);
 expect(response.status).toBe(200);
 expect((await response.json()).replies.at(-1).body).toBe("Your case is under review");
 expect((await read(post({}),{params:Promise.resolve({id:personalId})})).status).toBe(404);
 const second=randomUUID(),manager=randomUUID(),phone="+234"+String(parseInt(owner.slice(0,8),16)).padStart(10,"0");
 await query("UPDATE users SET phone=$2,kyc_tier=1,kyc_status='verified' WHERE id=$1",[owner,phone]);
 await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Manager',1,'verified',$3)",[manager,email(manager),manager.slice(0,8)]);
 await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,kyb_status,business_type) VALUES($1,$2,'Second Shop','verified','sme')",[second,manager]);
 const {memberId}=await inviteMember(second,manager,phone,"viewer");
 const invitation=(await listWorkspaces(owner)).find(w=>w.id===second)!.invitation!;
 expect(await acceptInvitation(owner,invitation,"viewer")).toBe(second);
 const csv=()=>reports(new Request("https://fixture.invalid/api/business/reports?view=statement&currency=NGN&from=2026-12-01&to=2026-12-31&format=csv"));
 workspace=company;
 const file=await csv();
 expect(file.status).toBe(200);
 expect(file.headers.get("Cache-Control")).toContain("no-store");
 expect(await file.text()).toMatch(/Opening[\s\S]*Closing/);
 workspace=second;
 expect((await (await business()).json()).business.id).toBe(second);
 expect((await csv()).status).toBe(403);
 workspace=randomUUID();
 expect((await csv()).status).toBe(404);
 workspace=second;
 await removeMember(second,manager,memberId);
 expect((await csv()).status).toBe(401);
 }finally{workspace=null;vi.unstubAllEnvs();jar.clear();portal="personal";}
});

it.skipIf(!process.env.DATABASE_URL)("signs in, saves the home wallet and refreshes both balances after test checkout",async()=>{
 const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok");
 expect(db.ok).toBe(true);
 const {signedInHome}=await import("@/lib/wallet/home");
 const {POST:save}=await import("@/app/api/settings/personal/route");
 const {POST:pay}=await import("@/app/api/demo/route");
 const {currentRates}=await import("@/lib/demo/service");
 const {walletQuote}=await import("@/lib/demo/exchange");
 const {setPin}=await import("@/lib/auth/pin");
 const id=randomUUID(),email=id+"@example.invalid",password=randomUUID();
 jar.clear();portal="personal";
 try{
  for(const [key,value] of Object.entries({SESSION_SECRET:randomUUID(),PII_MASTER_KEY:randomBytes(32).toString("base64"),
    APP_ENV:"test",RAVIION_ISOLATED_CHECKOUT:"true",NEXT_PUBLIC_TEST_CHECKOUT:"true",ENABLE_MOCKS:"false",
    KONEK_PROVIDER_DISABLED:"true",KONEK_PROGRAMME_REVOKED:"true"}))vi.stubEnv(key,value);
  expect(await signedInHome()).toBeNull();
  await query("INSERT INTO users(id,email,full_name,password_hash,referral_code) VALUES($1,$2,'Ada Test',$3,$4)",[id,email,await bcrypt.hash(password,4),id.slice(0,8)]);
  const signIn=()=>login(new NextRequest("https://fixture.invalid/api/auth/login",{method:"POST",body:JSON.stringify({email,password})}));
  expect((await signIn()).status).toBe(200);
  const home=await signedInHome();
  expect(home?.firstName).toBe("Ada");
  expect(home?.balances.map(x=>x.currency)).toEqual(["NGN","USD","GBP","EUR"]);
  const preference=(account:string)=>save(new Request("https://fixture.invalid/api/settings/personal",{method:"POST",body:JSON.stringify({account,key:"currency",value:"GBP",revision:0})}));
  expect((await preference(randomUUID())).status).toBe(409);
  expect((await preference(id)).status).toBe(200);
  await setPin(id,"3826");
  const amount=1000000,quoted=walletQuote(amount,await currentRates(),"NGN","GBP"),request=randomUUID();
  const checkout=(price:number,pin="3826")=>pay(new Request("https://fixture.invalid/api/demo?area=personal",{method:"POST",headers:{"Idempotency-Key":request},body:JSON.stringify({action:"convert",source:"NGN",destination:"GBP",amount,quoted:price,revision:0,option:0,method:"wallet",scenario:"approve",pin})}));
  expect((await checkout(quoted,"1111")).status).toBe(403);
  expect((await checkout(quoted+1)).status).toBe(409);
  expect((await checkout(quoted)).status).toBe(200);
  expect((await checkout(quoted)).status).toBe(200);
  jar.clear();
  expect((await signIn()).status).toBe(200);
  const after=await signedInHome();
  expect(after?.saved.currency?.value).toBe("GBP");
  expect(after?.simulation?.state.balance).toBe(Number(home?.simulation?.state.balance)-amount);
  expect(after?.simulation?.state.gbp).toBe(quoted);
  expect(after?.simulation?.history).toHaveLength(1);
  const statement=(currency:string,extra="")=>walletStatement(new NextRequest("https://fixture.invalid/api/wallet/statement?currency="+currency+extra));
  const ref=after!.simulation!.history[0].ref;
  for(const currency of ["NGN","GBP","EUR","USD"]){
    const file=await statement(currency);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-disposition")).toContain("simulation");
    const csv=await file.text();
    expect(csv.includes(ref)).toBe(["NGN","GBP"].includes(currency));
    expect(csv).not.toMatch(/partner|safe_haven|routing|walletRecord/i);
    const closing=csv.trim().split("\r\n").at(-1)!.split(",")[6];
    expect(closing).toBe((Number(after!.balances.find(b=>b.currency===currency)!.minor)/100).toFixed(2));
  }
  expect(await (await statement("GBP","&view=activity")).text()).toContain(ref);
  expect(await (await statement("GBP","&to=2000-01-01")).text()).not.toContain(ref);
  const {perform,desk}=await import("@/lib/demo/service");
  for(let i=1;i<=51;i++)await perform(id,"personal",randomUUID(),{action:"fund",amount:1,option:0,revision:i,method:"card",scenario:"approve",depositCode:"EUR"});
  expect((await desk(id,"personal")).history).toHaveLength(50);
  expect((await checkout(quoted)).status).toBe(200);
  expect((await desk(id,"personal")).revision).toBe(52);
  expect(await (await statement("GBP")).text()).toContain(ref);
  const pending={action:"virtual",amount:123,option:0,method:"transfer",depositCode:"USD",scenario:"pending",revision:52};
  await perform(id,"personal",randomUUID(),pending);
  await perform(id,"personal",randomUUID(),{...pending,scenario:"reject",revision:53});
  const events=await (await statement("USD","&view=activity")).text();
  expect(events).toMatch(/pending[\s\S]*failed/);
  expect(await (await statement("USD")).text()).not.toContain(",1.23,");
  await query("UPDATE raviion_demo.activity SET command=command-'walletRecord' WHERE owner_id=$1 AND revision=1",[id]);
  expect(await (await statement("GBP")).text()).toContain("limited history");
  await query("UPDATE raviion_demo.sessions SET snapshot=jsonb_set(snapshot,'{gbp}','42'::jsonb) WHERE owner_id=$1",[id]);
  expect((await statement("GBP")).status).toBe(409);
  portal="business";
  expect(await signedInHome()).toBeNull();
 }finally{jar.clear();portal="personal";vi.unstubAllEnvs();}
});
