import {randomUUID} from "node:crypto";
import {NextRequest} from "next/server";
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {query} from "@/lib/db";
import {setPin} from "@/lib/auth/pin";
import {getUserWalletAccount,getPlatformAccount} from "@/lib/ledger/accounts";
import {postJournal} from "@/lib/ledger/postJournal";
import {getBalance} from "@/lib/ledger/balance";
import {operations} from "@/lib/admin/operations";
import {POST as submit} from "@/app/api/purchases/route";
import {POST as check} from "@/app/api/purchases/airtime/[id]/route";

const user=randomUUID();
let actor=user,wallet:string,requeries=0;
vi.mock("@/lib/auth/session",()=>({getSessionUserId:async()=>actor}));
const request=(data:object)=>new NextRequest("https://fixture.invalid",{method:"POST",body:JSON.stringify(data)});
const order={serviceType:"airtime",provider:"vtpass",network:"MTN",phone:"08011111111",amountMinor:10000,pin:"4829",idempotencyKey:randomUUID()};
const calls:{request_id:string;amount?:number;serviceID?:string;phone?:string}[]=[];
describe.skipIf(!process.env.DATABASE_URL)("airtime transport with isolated responses",()=>{
 beforeAll(async()=>{
   const db=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok");
   if(!db.rows[0].ok)throw Error("Fixture database required");
   vi.stubGlobal("fetch",async(url:string,init:RequestInit)=>{
     if(!["https://vtpass.com/api/pay","https://vtpass.com/api/requery"].includes(url))throw Error("Unexpected URL");
     const body=JSON.parse(String(init.body));calls.push(body);
     if(url.endsWith("/pay")){
       if(body.phone===order.phone)throw Error("Interrupted response");
       return Response.json({code:"091",requestId:body.request_id});
     }
     if(requeries++===0)throw Error("Provider did not respond");
     return Response.json({code:"001",requestId:body.request_id,content:{transactions:{
       unique_element:order.phone,amount:100,product_name:"MTN Airtime VTU",status:"delivered",transactionId:"1234567"
     }}});
   });
   for(const [k,v] of Object.entries({VERCEL_ENV:"production",ENABLE_MOCKS:"false",VTPASS_AIRTIME:"live",VTPASS_API_KEY:"fixture",VTPASS_SECRET_KEY:"fixture",KONEK_PROVIDER_DISABLED:"false",KONEK_PROGRAMME_REVOKED:"false"}))vi.stubEnv(k,v);
   await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Fixture',2,'verified',$3)",[user,user+"@example.invalid",user.slice(0,8)]);
   await setPin(user,"4829");
   wallet=await getUserWalletAccount(user,"NGN");
   await postJournal({description:"Fixture",journalType:"funding",entries:[
     {accountId:await getPlatformAccount("NGN","gateway"),amountMinor:-50000,currency:"NGN"},
     {accountId:wallet,amountMinor:50000,currency:"NGN"}]});
 });
 afterAll(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
 it("blocks unrelated products and invalid PINs, reserves once and requeries the same order",async()=>{
   expect((await submit(request({...order,serviceType:"data"}))).status).toBe(503);
   expect((await submit(request({...order,pin:"0000"}))).status).toBe(401);
   expect(calls.length).toBe(0);
   const result=await (await submit(request(order))).json();
   expect(result.status).toBe("pending");
   expect((await (await submit(request(order))).json()).txnId).toBe(result.txnId);
   expect(calls).toHaveLength(1);
   expect(calls[0]).toMatchObject({serviceID:"mtn",phone:order.phone,amount:100});
   expect(await getBalance(wallet)).toBe(40000);
   const status=()=>check(request({}),{params:Promise.resolve({id:result.txnId})});
   actor=randomUUID();
   expect((await status()).status).toBe(404);
   actor=user;
   const staff=randomUUID(),operator=randomUUID(),email=operator+"@example.invalid";
   await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Test reviewer',$3)",[operator,email,operator.slice(0,8)]);
   await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'super_admin')",[staff,email]);
   const work=(action:string,details:object)=>operations(staff,{area:"risk",reason:"Provider timeout",evidence:"Enquiry T-404",action,...details},true);
   const opened=await work("open",{id:result.txnId,priority:"standard",partner:"payout",jurisdiction:"NG"});
   if(!("id" in opened))throw Error("Missing risk case");
   const caseId=opened.id;
   await work("assigned",{id:caseId,version:1});
   await work("escalate",{id:caseId,version:2});
   const noResponse=await status();
   expect(noResponse.status).toBe(503);
   expect(await noResponse.json()).toMatchObject({error:expect.stringContaining("do not buy again")});
   await expect(work("resolved",{id:caseId,version:3})).rejects.toThrow("awaiting a confirmed outcome");
   expect((await query("SELECT status FROM transactions WHERE id=$1",[result.txnId])).rows[0].status).toBe("pending_vendor");
   expect((await (await submit(request(order))).json()).txnId).toBe(result.txnId);
   const retry=await submit(request({...order,idempotencyKey:randomUUID()}));
   expect(retry.status).toBe(409);
   expect(await retry.json()).toMatchObject({code:"existing_payment",txnId:result.txnId,canRepeat:false});
   expect(await getBalance(wallet)).toBe(40000);
   expect((await (await status()).json()).status).toBe("delivered");
   await work("resolved",{id:caseId,version:3});
   expect((await query("SELECT state,reference,evidence FROM ops_cases WHERE id=$1",[caseId])).rows[0]).toEqual({
     state:"resolved",reference:result.txnId,evidence:"Enquiry T-404"
   });
   expect((await status()).status).toBe(404);
   expect(calls).toHaveLength(3);
   expect(calls.slice(1)).toEqual(Array(2).fill({request_id:calls[0].request_id}));
   expect(await getBalance(wallet)).toBe(40000);
   const failed=await submit(request({...order,idempotencyKey:randomUUID(),phone:"08022222222"}));
   expect((await failed.json()).status).toBe("failed");
   expect(await getBalance(wallet)).toBe(40000);
 },20000);
});
