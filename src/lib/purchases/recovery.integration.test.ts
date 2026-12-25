import {randomUUID} from "node:crypto";
import {AsyncLocalStorage} from "node:async_hooks";
import {NextRequest} from "next/server";
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {query} from "@/lib/db";
import {createSession} from "@/lib/auth/session";
import {setPin} from "@/lib/auth/pin";
import {getUserWalletAccount,getPlatformAccount} from "@/lib/ledger/accounts";
import {postJournal} from "@/lib/ledger/postJournal";
import {getBalance} from "@/lib/ledger/balance";
import {recoverStaleReservations} from "@/lib/ledger/reservationRecovery";
import {POST as check} from "@/app/api/verify/meter/route";
import {POST as pay} from "@/app/api/purchases/route";
import {GET as history} from "@/app/api/purchases/recovery/route";
import {supplierQueue} from "./recovery";

const devices=new AsyncLocalStorage<Map<string,string>>();
const a=new Map<string,string>(),b=new Map<string,string>(),stranger=new Map<string,string>();
vi.mock("next/headers",()=>({cookies:()=>({
  get:(name:string)=>({value:devices.getStore()?.get(name)}),
  set:(name:string,value:string)=>devices.getStore()?.set(name,value)
})}));
const user=randomUUID(),other=randomUUID(),staff=randomUUID(),second=randomUUID();
const meter={serviceType:"electricity",network:"IKEDC",phone:"00000129999",meterType:"prepaid",amountMinor:15000};
const request=(data:object)=>new NextRequest("https://fixture.invalid",{method:"POST",body:JSON.stringify(data)});
async function verify(input:object=meter,device=a){return devices.run(device,async()=>check(request(input)));}
async function purchase(device:Map<string,string>,checkId:string,overrides:object={}){
  return devices.run(device,async()=>pay(request({...meter,recipientExtra:{meterType:"prepaid"},checkId,
    idempotencyKey:randomUUID(),pin:"4829",...overrides})));
}
let wallet:string;
describe.skipIf(!process.env.DATABASE_URL)("personal payment recovery across sessions",()=>{
  beforeAll(async()=>{
    if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok) throw Error("Lab required");
    vi.stubEnv("SESSION_SECRET",randomUUID());
    for(const id of [user,other,staff,second]){
      const email=id+"@example.invalid";
      await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Fixture',5,'verified',$3)",[id,email,id.slice(0,8)]);
      if([staff,second].includes(id)) await query("INSERT INTO admin_users(id,email,role) VALUES ($1,$2,'finance')",[id,email]);
    }
    await query("UPDATE vendors SET healthy=true WHERE id IN ('mock_vtu','mock_vtu_2')");
    for(const jar of [a,b,stranger]) await devices.run(jar,()=>createSession(jar===stranger?other:user));
    expect(a.get("raviion_session")).not.toBe(b.get("raviion_session"));
    await setPin(user,"4829");
    wallet=await getUserWalletAccount(user,"NGN");
    await postJournal({description:"Fixture",journalType:"funding",entries:[
      {accountId:await getPlatformAccount("NGN","gateway"),amountMinor:-120000,currency:"NGN"},
      {accountId:wallet,amountMinor:120000,currency:"NGN"}]});
  },20000);
  afterAll(()=>vi.unstubAllEnvs());
  it("rejects invalid, unavailable, changed, expired and cross-owner checks before any hold",async()=>{
    for(const phone of ["123","00000000000","00000008888"]) expect((await verify({...meter,phone})).status).toBe(400);
    const detail=await (await verify()).json();
    expect(detail).toMatchObject({simulation:true,feeMinor:0,totalMinor:15000});
    expect((await purchase(a,detail.checkId,{amountMinor:16000})).status).toBe(400);
    expect((await purchase(a,detail.checkId,{recipientExtra:{meterType:"postpaid"}})).status).toBe(400);
    const wrong=await (await verify(meter,stranger)).json();
    expect((await purchase(b,wrong.checkId)).status).toBe(400);
    await query("UPDATE bill_checks SET valid_until=now()-interval '1 minute' WHERE id=$1",[detail.checkId]);
    expect((await purchase(a,detail.checkId)).status).toBe(400);
    expect(await getBalance(wallet)).toBe(120000);
    expect((await query("SELECT id FROM transactions WHERE user_id=$1",[user])).rowCount).toBe(0);
  },20000);
  it("serializes two devices, claims a stalled case once and closes only after original delivery",async()=>{
    const first=await (await verify()).json(),next=await (await verify(meter,b)).json();
    const responses=await Promise.all([purchase(a,first.checkId),purchase(b,next.checkId)]);
    expect(responses.map(r=>r.status).sort()).toEqual([200,409]);
    const conflict=await responses.find(r=>r.status===409)!.json();
    const accepted=await responses.find(r=>r.ok)!.json();
    const id=accepted.txnId;
    expect(conflict).toMatchObject({txnId:id,canRepeat:false});
    expect(accepted.status).toBe("pending");
    expect(await getBalance(wallet)).toBe(105000);
    const listing=await devices.run(b,()=>history());
    expect(listing.headers.get("cache-control")).toContain("no-store");
    const data=await listing.json();
    expect(data.items).toHaveLength(1);
    expect(data.items[0]).toMatchObject({id,ending:"9999",outstanding:true});
    expect(JSON.stringify(data)).not.toContain(meter.phone);
    expect((await (await devices.run(stranger,()=>history())).json()).items).toHaveLength(0);
    expect((await history()).status).toBe(401);
    await query("UPDATE transactions SET created_at=now()-interval '8 minutes' WHERE id=$1",[id]);
    await query("UPDATE reservations SET created_at=now()-interval '8 minutes' WHERE txn_id=$1",[id]);
    await expect(supplierQueue(user)).rejects.toThrow();
    const claim={id,reason:"delivery_pending"};
    const attempts=await Promise.allSettled([supplierQueue(staff,claim),supplierQueue(second,claim)]);
    expect(attempts.filter(x=>x.status==="fulfilled")).toHaveLength(1);
    expect(await getBalance(wallet)).toBe(105000);
    // Lost vendor acknowledgement. Never trust a reference belonging to a different payment.
    await query("UPDATE transactions SET vendor_ref='unrelated' WHERE id=$1",[id]);
    await recoverStaleReservations(5);
    expect((await query("SELECT status FROM reservations WHERE txn_id=$1",[id])).rows[0].status).toBe("held");
    await query("UPDATE transactions SET vendor_ref=NULL WHERE id=$1",[id]);
    await recoverStaleReservations(5);
    await recoverStaleReservations(5);
    expect((await query("SELECT 1 FROM open_supplier_cases WHERE txn_id=$1",[id])).rowCount).toBe(0);
    expect((await query("SELECT 1 FROM journals WHERE txn_id=$1 AND journal_type='settlement'",[id])).rowCount).toBe(1);
    expect((await (await devices.run(b,()=>history())).json()).items[0].status).toBe("delivered");
    const checkId=(await (await verify()).json()).checkId;
    expect(await (await purchase(b,checkId)).json()).toMatchObject({txnId:id,canRepeat:true});
    expect(await getBalance(wallet)).toBe(105000);
    expect((await purchase(b,checkId,{repeatOf:id})).status).toBe(200);
    expect(await getBalance(wallet)).toBe(90000);
    await recoverStaleReservations(0);
  },30000);
  it("validates a cable package, invalidates changed pricing and consumes the matching proof once",async()=>{
    await setPin(other,"4829");
    const tvWallet=await getUserWalletAccount(other,"NGN");
    await postJournal({description:"TV fixture",journalType:"funding",entries:[
      {accountId:await getPlatformAccount("NGN","gateway"),amountMinor:-12000,currency:"NGN"},
      {accountId:tvWallet,amountMinor:12000,currency:"NGN"}]});
    const sku=randomUUID();
    await query(`INSERT INTO catalog_items(vendor,service_type,external_id,name,network,cost_minor,price_minor,currency,active)
      VALUES ('mock_vtu','cable',$1,'Synthetic TV','dstv',2000,3000,'NGN',true)`,[sku]);
    const input={serviceType:"cable",phone:"TV123456",network:"dstv",planExternalId:sku,amountMinor:3000};
    const proof=await (await verify(input,stranger)).json();
    expect(proof.verified).toBe(true);
    await query("UPDATE catalog_items SET price_minor=3500 WHERE external_id=$1",[sku]);
    const args={...input,walletMinor:3000,recipientExtra:{}};
    expect((await purchase(stranger,proof.checkId,args)).status).toBe(400);
    await query("UPDATE catalog_items SET price_minor=3000 WHERE external_id=$1",[sku]);
    const one=await (await purchase(stranger,proof.checkId,args)).json();
    expect(one.status).toBe("delivered");
    expect((await purchase(stranger,proof.checkId,{...args,repeatOf:one.txnId})).status).toBe(400);
    expect(await getBalance(tvWallet)).toBe(9000);
  },20000);
});
