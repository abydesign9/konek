import {randomUUID} from "node:crypto";
import {NextRequest} from "next/server";
import {beforeAll,afterAll,describe,expect,it,vi} from "vitest";
import {query} from "@/lib/db";
import {POST as fund} from "@/app/api/wallet/fund/route";
import {POST as finish} from "@/app/api/payments/mock/complete/route";
import {GET as banks,POST as link} from "@/app/api/bank-accounts/route";
import {POST as withdraw} from "@/app/api/withdrawals/route";
import {setPin} from "@/lib/auth/pin";
import {paymentGateway} from "@/lib/payments";
import {ngnActivity} from "./ngnActivity";
import {recoverNgnFunding} from "./ngn";
import {parseNaira} from "./parseNaira";

const owner=randomUUID(),other=randomUUID();
let actor=owner;
vi.mock("@/lib/auth/session",()=>({getSessionUserId:async()=>actor}));
vi.mock("@/lib/notifications/send",()=>({sendNotification:async()=>{}}));
vi.mock("@/lib/promotions/promotionsService",()=>({recordDeposit:async()=>{}}));
const request=(body:object)=>new NextRequest("https://fixture.invalid",{method:"POST",body:JSON.stringify(body)});
const start=(amountMinor:number,idempotencyKey:string=randomUUID())=>fund(request({amountMinor,idempotencyKey}));
const complete=(reference:string,action="approve")=>finish(request({reference,action}));
describe.skipIf(!process.env.DATABASE_URL)("personal NGN simulator",()=>{
  beforeAll(async()=>{
    if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok) throw Error("Lab required");
    vi.stubEnv("PII_MASTER_KEY",Buffer.alloc(32,17).toString("base64"));
    for(const id of [owner,other]) await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Fixture',5,'verified',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
    await setPin(owner,"4829");
  });
  afterAll(()=>{vi.unstubAllEnvs();vi.restoreAllMocks();});
  it("uses exact kobo and rejects ambiguous or unsafe amounts",async()=>{
    expect(parseNaira("100.29")).toBe(10029);
    for (const value of ["1e4","100.005","-1","90071992547409.92"]) expect(parseNaira(value)).toBeNull();
    expect((await start(Number.MAX_SAFE_INTEGER+1)).status).toBe(400);
  });
  it("isolates open checkouts and credits one signed approval once",async()=>{
    const key=randomUUID();
    const [a,b]=await Promise.all([start(50100,key),start(50100,key)]);
    const {txnId}=await a.json();
    expect(txnId).toBeTruthy();
    expect((await b.json()).txnId).toBe(txnId);
    expect((await start(50101,key)).status).toBe(409);
    expect((await start(50100)).status).toBe(409);
    expect(await ngnActivity(owner)).toMatchObject({available:"0",pending:"50100",held:"0"});
    actor=other;
    try {
      expect((await complete(txnId)).status).toBe(404);
      expect((await ngnActivity(other)).items).toHaveLength(0);
    } finally { actor=owner; }
    await Promise.all([complete(txnId),complete(txnId)]);
    expect(await ngnActivity(owner)).toMatchObject({available:"50100",pending:"0"});
    expect((await complete(txnId,"cancel")).status).toBe(409);
    expect((await query("SELECT id FROM journals WHERE txn_id=$1",[txnId])).rows).toHaveLength(1);
  });
  it("cancels only open test checkouts and cannot revive them",async()=>{
    const {txnId}=await (await start(10200)).json();
    expect((await complete(txnId,"cancel")).status).toBe(200);
    expect((await complete(txnId)).status).toBe(409);
    expect((await ngnActivity(owner)).pending).toBe("0");
  });
  it("keeps a lost acknowledgement on one reference with no second submission",async()=>{
    const spy=vi.spyOn(paymentGateway,"initialize").mockRejectedValueOnce(Error("lost"));
    const key=randomUUID();
    const first=await start(15000,key);
    expect(first.status).toBe(202);
    const {txnId}=await first.json();
    expect((await (await start(15000,key)).json()).txnId).toBe(txnId);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    expect((await complete(txnId)).status).toBe(409);
    expect((await query("SELECT reference FROM financial_reviews WHERE reference=$1",[txnId])).rows).toHaveLength(1);
  });
  it("recovers a committed simulator receipt after interruption without a second credit",async()=>{
    const {txnId}=await (await start(10700)).json();
    await query("UPDATE ngn_funding_intents SET state='confirmed' WHERE txn_id=$1",[txnId]);
    await query("UPDATE transactions SET vendor_response=$2 WHERE id=$1",[txnId,{mock_completed:true}]);
    await Promise.all([recoverNgnFunding(),recoverNgnFunding()]);
    expect((await ngnActivity(owner)).available).toBe("60800");
  });
  it("rejects typed destinations and checks PIN and owner before paying the masked fixture",async()=>{
    expect((await link(request({bankCode:"044",accountNumber:"0000000000"}))).status).toBe(422);
    const bank=await (await link(request({fixture:true}))).json();
    expect(bank.verified).toBe(true);
    expect((await (await banks()).json()).accounts[0]).not.toHaveProperty("account_number_encrypted");
    const body={bankAccountId:bank.id,pin:"4829",amountMinor:10000,idempotencyKey:randomUUID()};
    expect((await withdraw(request({...body,pin:"1234"}))).status).toBe(401);
    expect((await withdraw(request(body))).status).toBe(200);
    expect((await withdraw(request(body))).status).toBe(200);
    expect((await ngnActivity(owner)).available).toBe("50800");
    await query("UPDATE users SET identity_generation=identity_generation+1 WHERE id=$1",[owner]);
    expect((await (await banks()).json()).accounts[0].verified).toBe(false);
    expect((await link(request({fixture:true}))).status).toBe(200);
    await query("UPDATE ngn_bank_proofs SET revoked_at=now() WHERE bank_id=$1",[bank.id]);
    expect((await link(request({fixture:true}))).status).toBe(403);
  });
});
