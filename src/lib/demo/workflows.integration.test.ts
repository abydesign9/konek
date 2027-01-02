import bcrypt from "bcryptjs";
import {PATCH as replacePin,POST as createPin} from "@/app/api/auth/pin/route";
import {sampleAccount} from "./receiving";
import {GET as readProfile,PATCH as saveProfile} from "@/app/api/profile/route";
import {NextRequest} from "next/server";
import {setPin} from "@/lib/auth/pin";
import {randomUUID} from "node:crypto";
import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {query} from "@/lib/db";
import {desk,perform} from "./service";
import {groups,type Area,type Action} from "./catalog";
import {GET,POST} from "@/app/api/demo/route";

const owner=randomUUID(),other=randomUUID();
let user:string|null=null;
vi.mock("@/lib/auth/session",()=>({businessRequest:async()=>false,getSessionUserId:async()=>user}));
describe.skipIf(!process.env.DATABASE_URL)("separate demo accounts",()=>{
  beforeAll(async()=>{
    const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND (inet_server_addr() IS NULL OR inet_server_addr()='127.0.0.1') AS ok");
    if(!db.ok)throw Error("Synthetic database only");
    for(const [key,value] of Object.entries({
      APP_ENV:"test", RAVIION_ISOLATED_CHECKOUT:"true", NEXT_PUBLIC_TEST_CHECKOUT:"true",
      KONEK_PROVIDER_DISABLED:"true", KONEK_PROGRAMME_REVOKED:"true", ENABLE_MOCKS:"false"
    })) vi.stubEnv(key,value);
    for(const id of [owner,other])await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Demo',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
  });
  afterAll(async()=>{vi.unstubAllEnvs();await query("DELETE FROM users WHERE id=ANY($1)",[[owner,other]]);});
  async function run(action:Action,amount:number,area:Area="personal"){
    const {revision}=await desk(owner,area);
    return perform(owner,area,randomUUID(),{action,amount,revision,option:0});
  }
  it("requires a session and ignores supplied ownership and balance",async()=>{
    const url="http://localhost/api/demo?area=personal";
    expect((await GET(new Request(url))).status).toBe(401);
    user=owner;
    const key=randomUUID();
    await setPin(owner,"3826");
    const post=(amount=12345,pin="3826")=>POST(new Request(url,{method:"POST",headers:{"Idempotency-Key":key},body:JSON.stringify({pin,action:"send",ending:"0023",bank:"044",method:"wallet",scenario:"approve",payment:{payFrom:"NGN",billCurrency:"NGN",debit:amount},amount,option:0,revision:0,owner:other,balance:0})}));
    expect((await post(12345,"1111")).status).toBe(403);
    const [first,second]=await Promise.all([post(),post()]);
    expect(first.status).toBe(200);
    expect((await first.json()).receipt).toEqual((await second.json()).receipt);
    expect((await post(555)).status).toBe(409);
    expect((await desk(owner,"personal")).state.balance).toBe(24865000-12345);
    expect((await desk(other,"personal")).history).toHaveLength(0);
    expect((await desk(owner,"agent")).revision).toBe(0);
  });
  it("rejects checkout requests missing a selected wallet",async()=>{
    user=owner;
    for(const action of ["send","electricity","fund","virtual","abroad"]){
      const response=await POST(new Request("https://fixture.invalid/api/demo?area=personal",{method:"POST",
        headers:{"Idempotency-Key":randomUUID()},body:JSON.stringify({action,amount:500,option:0,revision:1,method:"wallet",scenario:"approve",pin:"3826"})}));
      expect(response.status).toBe(400);
    }
    expect((await desk(owner,"personal")).revision).toBe(1);
  });
  it("serializes competing actions and rejects malformed orders",async()=>{
    const command={revision:1,amount:100,option:0,action:"fund"};
    const send=()=>perform(owner,"personal",randomUUID(),command);
    expect((await Promise.allSettled([send(),send()])).filter(x=>x.status==="fulfilled")).toHaveLength(1);
    await expect(run("withdraw",100000000)).rejects.toThrow("too low");
    await expect(run("sale",500)).rejects.toThrow("available action");
    await expect(run("esim",1)).rejects.toThrow("amount");
    await expect(run("fund",-100)).rejects.toThrow();
    await expect(run("fund",1.5)).rejects.toThrow();
  });
  it("runs each product through its server-side transitions",async()=>{
    await run("reset",0);
    await run("issue",0);await run("freeze",0);
    await expect(run("spend",1)).rejects.toThrow();
    await run("unfreeze",0);await run("limit",5000);await run("spend",5000);
    await expect(run("spend",1)).rejects.toThrow();
    await run("esim",500000);await run("install",0);await run("renew",500000);
    await run("save",4500);await run("release",4500);
    await expect(run("release",1)).rejects.toThrow();
    await run("abroad",100000);await run("convert",100000);await run("sell",10);
    await run("request",7500);await run("collect",7500);
    await expect(run("collect",7500)).rejects.toThrow();
    await run("schedule",10000);await run("run",10000);await run("cancel",0);
    for(const a of ["withdraw","convert","airtime","data","electricity","cable","betting","exam","gift","router","international","roaming","tuition","call"] as const)await run(a,15000);
    await run("sale",10000,"agent");await run("commission",200,"agent");
    await run("invoice",30000,"business");await run("paid",30000,"business");
    await run("refund",30000,"business");await run("vendor",5000,"business");await run("payroll",10001,"business");
    for(const a of ["market","fees","virtual","squad"] as const)await run(a,500);
    for(const a of ["businessFund","businessTransfer","businessCard","registration","subscription","distribution","campaign","travel","commerce"] as const)await run(a,500,"business");
    await run("agentFund",500,"agent");
    for(const area of ["personal","business","agent"] as const){
      const {state,history}=await desk(owner,area);
      expect(history.map(x=>x.action)).toEqual(expect.arrayContaining(groups[area]));
      expect(history.reduce((n,r)=>n+r.delta,24865000)).toBe(state.balance);
    }
    expect((await query("SELECT id FROM transactions WHERE user_id=$1",[owner])).rowCount).toBe(0);
    expect((await query("SELECT id FROM ledger_accounts WHERE owner_id=$1",[owner])).rowCount).toBe(0);
  });
  it("isolates declined and pending payments, then resolves exactly once",async()=>{
    const charge=async(method:string,scenario:string,amount=100)=>{
      const {revision}=await desk(other,"business");
      return perform(other,"business",randomUUID(),{action:"vendor",option:0,method,scenario,amount,revision});
    };
    expect((await charge("card","decline")).delta).toBe(0);
    expect((await charge("transfer","pending")).delta).toBe(0);
    await expect(charge("transfer","receive",200)).rejects.toThrow();
    await expect(charge("wallet","approve")).rejects.toThrow();
    expect((await charge("transfer","reject")).status).toBe("failed");
    await charge("transfer","pending");
    expect((await charge("transfer","receive")).delta).toBe(-100);
    await expect(charge("transfer","receive")).rejects.toThrow();
    await charge("card","approve");
    await charge("wallet","approve");
    expect((await desk(other,"business")).state.balance).toBe(24864700);
    expect((await query("SELECT id FROM transactions WHERE user_id=$1",[other])).rowCount).toBe(0);
    expect((await GET(new Request("http://localhost/api/demo?area=business"))).status).toBe(403);
    expect((await GET(new Request("http://localhost/api/business/payment-tests?area=personal"))).status).toBe(403);
  });
  it("persists contact phone without changing login identity or another user's profile",async()=>{
    user=owner;
    expect((await saveProfile(new NextRequest("https://fixture.invalid/api/profile",{method:"PATCH",body:JSON.stringify({email:"other@example.invalid"})}))).status).toBe(403);
    const password=randomUUID();
    await query("UPDATE users SET password_hash=$2 WHERE id=$1",[owner,await bcrypt.hash(password,10)]);
    const patch=(contactPhone:string,currentPassword:string=password)=>saveProfile(new NextRequest("https://fixture.invalid/api/profile",{method:"PATCH",body:JSON.stringify({contactPhone,currentPassword,currentPin:"3826"})}));
    expect((await patch("123")).status).toBe(400);
    expect((await patch("08011234567","wrong")).status).toBe(403);
    expect((await patch("0801 123 4567")).status).toBe(200);
    expect((await (await readProfile()).json()).phone).toBe("+2348011234567");
    expect((await query("SELECT phone FROM users WHERE id=$1",[owner])).rows[0].phone).toBeNull();
    const req=(body:object)=>new NextRequest("https://fixture.invalid/api/auth/pin",{method:"PATCH",body:JSON.stringify(body)});
    expect((await createPin(req({pin:"1298"}))).status).toBe(409);
    const change={currentPassword:password,currentPin:"3826",newPin:"6071"};
    expect((await replacePin(req({...change,currentPassword:"wrong"}))).status).toBe(403);
    expect((await replacePin(req({...change,currentPin:"6985"}))).status).toBe(403);
    expect((await replacePin(req(change))).status).toBe(200);
    user=other;
    expect((await (await readProfile()).json()).phone).toBeNull();
  });
  it("keeps a stable test account and credits a confirmed incoming deposit only once",async()=>{
    expect(sampleAccount(owner)).toMatch(/^00[0-9]{8}$/);
    expect(sampleAccount(owner)).not.toBe(sampleAccount(other));
    const initial=await desk(other,"personal");
    const data={action:"virtual",amount:30000,option:0,method:"transfer",revision:initial.revision,scenario:"pending"};
    await perform(other,"personal",randomUUID(),data);
    const pending=await desk(other,"personal");
    expect(pending.state.balance).toBe(initial.state.balance);
    const key=randomUUID(),confirmation={...data,revision:pending.revision,scenario:"receive"};
    await perform(other,"personal",key,confirmation);
    await perform(other,"personal",key,confirmation);
    expect((await desk(other,"personal")).state.balance).toBe(initial.state.balance+30000);
  });

  it("keeps a pending euro deposit locked to its own wallet across retries",async()=>{
    const initial=await desk(other,"personal");
    const data={action:"virtual",depositCode:"EUR",amount:2300,option:0,method:"transfer",revision:initial.revision,scenario:"pending"};
    await perform(other,"personal",randomUUID(),data);
    const pending=await desk(other,"personal");
    expect(pending.state.eur).toBe(initial.state.eur);
    const confirm={...data,revision:pending.revision,scenario:"receive"};
    await expect(perform(other,"personal",randomUUID(),{...confirm,depositCode:"GBP"})).rejects.toThrow();
    const key=randomUUID();
    await perform(other,"personal",key,confirm);
    await perform(other,"personal",key,confirm);
    const final=await desk(other,"personal");
    expect(final.state.eur).toBe((initial.state.eur??0)+2300);
    expect(final.state.balance).toBe(initial.state.balance);
    expect(final.history[0].currency).toBe("EUR");
  });
});

describe.skipIf(!process.env.DATABASE_URL)("service wallet debits",()=>{
 it("serializes, replays and rejects tampered bills without a second debit",async()=>{
  const {currentRates}=await import("./service");
  const {paymentQuote}=await import("./servicePayment");
  const {walletKey,walletCodes}=await import("./exchange");
  const db=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AS ok");
  if(!db.rows[0].ok)throw Error("Synthetic database only");
  const id=randomUUID();
  try{
   for(const [k,v] of Object.entries({APP_ENV:"test",RAVIION_ISOLATED_CHECKOUT:"true",NEXT_PUBLIC_TEST_CHECKOUT:"true",KONEK_PROVIDER_DISABLED:"true",KONEK_PROGRAMME_REVOKED:"true",ENABLE_MOCKS:"false"}))vi.stubEnv(k,v);
   await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Wallet',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
   for(const payFrom of walletCodes){
    const {revision}=await desk(id,"personal");
    await perform(id,"personal",randomUUID(),{revision,action:"fund",depositCode:payFrom,method:"card",scenario:"approve",option:0,amount:1000000});
    const before=await desk(id,"personal");
    const debit=paymentQuote(10000,payFrom,"NGN",await currentRates())!.debit;
    const payment={payFrom,billCurrency:"NGN",debit};
    const cmd={action:"electricity",ending:"0042",selection:"Eko",provider:"user-selected",routing:{partner:"user-selected"},amount:10000,payment,method:"wallet",scenario:"approve",option:0,revision:before.revision};
    const key=randomUUID();
    await expect(perform(id,"personal",randomUUID(),{...cmd,payment:{...payment,debit:1}})).rejects.toThrow();
    const [a,b]=await Promise.all([perform(id,"personal",key,cmd),perform(id,"personal",key,cmd)]);
    expect(a).toEqual(b);
    expect(a.amount).toBe(debit);
    expect(a.currency).toBe(payFrom);
    const audit=await query("SELECT command->'routing' AS routing FROM raviion_demo.activity WHERE owner_id=$1 AND request_id=$2",[id,key]);
    expect(audit.rows[0].routing).toMatchObject({partner:"vtpass",role:"utilities",mode:"mock",status:"confirmed"});
    expect(JSON.stringify(a)).not.toMatch(/routing|vtpass|user-selected|partner/);
    const after=await desk(id,"personal");
    expect(JSON.stringify(after)).not.toMatch(/routing|vtpass|user-selected|partner/);
    for(const c of walletCodes)expect(after.state[walletKey[c]]??0).toBe((before.state[walletKey[c]]??0)-(c===payFrom?debit:0));
   }
   const {personalPurchases}=await import("./purchases.server");
   const summary=await personalPurchases(id,(await desk(id,"personal")).revision);
   for(const c of walletCodes)expect(summary.totals[c]).toBe(paymentQuote(10000,c,"NGN",await currentRates())!.debit);
   expect(summary.recent).toEqual([{type:"electricity",amount_minor:"10000",recipient:{phone:"•••• 0042",network:"Eko"}}]);
   expect((await personalPurchases(id,1)).totals.NGN).toBe(0);
   expect((await personalPurchases(randomUUID(),20)).recent).toEqual([]);
   const {GET:read,POST:activate}=await import("@/app/api/wallet/activation/route");
   const url="https://fixture.invalid/api/wallet/activation";
   user=null;
   expect((await read(new Request(url))).status).toBe(401);
   user=id;
   await setPin(id,"3826");
   const request=(currency:string,consent=true)=>activate(new Request(url,{method:"POST",body:JSON.stringify({currency,consent,pin:"3826"})}));
   expect((await request("GBP",false)).status).toBe(400);
   expect((await request("XYZ")).status).toBe(400);
   const original=await desk(id,"personal");
   const [a,b]=await Promise.all([request("GBP"),request("GBP")]);
   expect(a.status).toBe(200);
   expect(await a.json()).toEqual(await b.json());
   expect(await desk(id,"personal")).toEqual(original);
   const status=await (await read(new Request(url))).json();
   expect(status.accounts.filter((a:{status:string})=>a.status==="active")).toMatchObject([{currency:"GBP"}]);
   expect(JSON.stringify(status)).not.toMatch(/partner|routing|reference|safe_haven/);
   user=randomUUID();
   expect((await (await read(new Request(url))).json()).accounts.every((a:{status:string})=>a.status==="inactive")).toBe(true);
  }finally{await query("DELETE FROM users WHERE id=$1",[id]);vi.unstubAllEnvs();}
 });
});
