import {beforeAll,afterAll,describe,it,expect,vi} from "vitest";
import {randomUUID} from "node:crypto";
import {NextRequest} from "next/server";
import {query} from "@/lib/db";
import {getBalance} from "@/lib/ledger/balance";
import {getPlatformAccount,getUserWalletAccount} from "@/lib/ledger/accounts";
import {postJournal} from "@/lib/ledger/postJournal";
import {reviewRefund} from "@/lib/ledger/refund";
import {marketplacePurchase} from "@/lib/marketplace/purchase";
import {setPin} from "@/lib/auth/pin";
import {GET,POST} from "@/app/api/purchases/favourites/route";
import {POST as reveal} from "@/app/api/esim/[txnId]/activation/route";
import {POST as submit} from "@/app/api/esim/[txnId]/service/route";
import {getEsimUsage} from "./esimService";
import {serviceOrder,reconcileCancellations} from "./service";

const user=randomUUID(),maker=randomUUID(),checker=randomUUID(),product=randomUUID();
let actor:string=user,wallet:string;
vi.mock("@/lib/auth/session",()=>({getSessionUserId:async()=>actor}));
const request=(data:object)=>new NextRequest("https://fixture.invalid",{method:"POST",body:JSON.stringify(data)});
const order=()=>marketplacePurchase({userId:user,catalogProductId:product,idempotencyKey:randomUUID()});
describe.skipIf(!process.env.DATABASE_URL)("isolated eSIM servicing and bill favourites",()=>{
  beforeAll(async()=>{
    if(!(await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok")).rows[0].ok) throw Error("Lab required");
    for(const id of [user,maker,checker]){
      const email=id+"@example.invalid";
      await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Synthetic',5,'verified',$3)",[id,email,id.slice(0,8)]);
      if(id!==user) await query("INSERT INTO admin_users(id,email,role) VALUES ($1,$2,'finance')",[id,email]);
    }
    await setPin(user,"4829");
    await query("UPDATE vendors SET enabled=true,healthy=true,maintenance=false WHERE id='mock_vtu'");
    await query("UPDATE service_controls SET mode='internal',version=version+1 WHERE service='esim_marketplace'");
    await query(`INSERT INTO catalog_products(id,fingerprint,operator,data_amount,validity,currency,display_price_minor,display_name)
      VALUES ($1,$2,'Fixture',1,7,'NGN',10000,'Test pack')`,[product,randomUUID()]);
    await query(`INSERT INTO supplier_products(catalog_product_id,supplier_id,supplier_sku,supplier_cost_minor,currency)
      VALUES ($1,'mock_vtu',$2,100,'NGN')`,[product,randomUUID()]);
    await query(`INSERT INTO marketplace_eligibility(user_id,product_id,supplier_id,cohort,max_ngn_minor,valid_until)
      VALUES ($1,$2,'mock_vtu','internal',10000,now()+interval '1 hour')`,[user,product]);
    wallet=await getUserWalletAccount(user,"NGN");
    await postJournal({description:"Fixture",journalType:"funding",entries:[
      {accountId:await getPlatformAccount("NGN","gateway"),amountMinor:-80000,currency:"NGN"},
      {accountId:wallet,amountMinor:80000,currency:"NGN"}]});
  });
  afterAll(async()=>{if(wallet) await query("UPDATE service_controls SET mode='off',version=version+1 WHERE service='esim_marketplace'");});
  it("requires new consent for a changed wallet total and rejects unconfirmed stock",async()=>{
    const before=await getBalance(wallet);
    await expect(marketplacePurchase({userId:user,catalogProductId:product,idempotencyKey:randomUUID(),
      quote:{walletMinor:9999,priceMinor:10000,currency:"NGN",operator:"Fixture",validity:7,dataAmount:1}})).rejects.toThrow();
    await query("UPDATE supplier_products SET stock_status='unknown' WHERE catalog_product_id=$1",[product]);
    try{await expect(order()).rejects.toThrow();}
    finally{await query("UPDATE supplier_products SET stock_status='in_stock' WHERE catalog_product_id=$1",[product]);}
    expect(await getBalance(wallet)).toBe(before);
  });
  it("blocks activation and premature credit, reconciles two events and repays exactly once",async()=>{
    const before=await getBalance(wallet);
    const {txnId:id}=await order();
    expect((await getEsimUsage(id,user)).status).toBe("issued");
    await expect(serviceOrder(maker,id,{action:"cancel"})).rejects.toThrow();
    const ctx={params:{txnId:id}};
    expect((await submit(request({action:"cancel",pin:"1111"}),ctx)).status).toBe(403);
    expect((await submit(request({action:"cancel",pin:"4829"}),ctx)).status).toBe(200);
    expect((await reveal(request({pin:"4829"}),ctx)).status).toBe(409);
    await expect(reviewRefund(id,maker,{action:"inspect"})).rejects.toThrow(/credit/);
    await reconcileCancellations();
    expect(await serviceOrder(user,id,{action:"cancel"})).toMatchObject({stage:"cancelled"});
    await Promise.all([reconcileCancellations(),reconcileCancellations()]);
    const info=await reviewRefund(id,maker,{action:"inspect"});
    expect(await getBalance(wallet)).toBe(before-10000);
    if(!("creditRef" in info) || !info.creditRef) throw new Error("Missing matched supplier credit");
    const payload={action:"request",amountMinor:10000,reason:"provider_return",destination:"wallet",evidence:info.creditRef} as const;
    await expect(reviewRefund(id,maker,{...payload,evidence:randomUUID()})).rejects.toThrow();
    const {caseId}=await reviewRefund(id,maker,payload);
    const approve={action:"approve",caseId:caseId!} as const;
    await expect(reviewRefund(id,maker,approve)).rejects.toThrow();
    const results=await Promise.allSettled([reviewRefund(id,checker,approve),reviewRefund(id,checker,approve)]);
    expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
    expect(await getBalance(wallet)).toBe(before);
    expect(await serviceOrder(user,id,{action:"inspect"})).toMatchObject({stage:"refunded"});
  },20000);
  it("rejects cancellation after reveal, stale prices and duplicate allowance changes",async()=>{
    const {txnId:id}=await order();
    expect((await reveal(request({pin:"4829"}),{params:{txnId:id}})).status).toBe(200);
    await getEsimUsage(id,user);
    await expect(serviceOrder(user,id,{action:"cancel"})).rejects.toThrow();
    const quote=await serviceOrder(user,id,{action:"inspect"});
    const input={action:"topup",key:randomUUID(),mb:quote.mb!,price:quote.price!,beforeMb:quote.beforeMb!,expiresAt:quote.expiresAt!} as const;
    await expect(serviceOrder(user,id,{...input,price:1})).rejects.toThrow();
    const before=await getBalance(wallet);
    await query("UPDATE service_controls SET mode='maintenance',version=version+1 WHERE service='esim_marketplace'");
    try{await expect(serviceOrder(user,id,input)).rejects.toThrow();}
    finally{await query("UPDATE service_controls SET mode='internal',version=version+1 WHERE service='esim_marketplace'");}
    const [a,b]=await Promise.all([serviceOrder(user,id,input),serviceOrder(user,id,input)]);
    expect(a.receipt).toBeTruthy();expect(a.receipt).toBe(b.receipt);
    await expect(serviceOrder(user,id,{...input,key:randomUUID()})).rejects.toThrow();
    expect(await getBalance(wallet)).toBe(before-10000);
    expect((await getEsimUsage(id,user)).totalMb).toBe(2048);
    await query("UPDATE supplier_products SET stock_status='out_of_stock' WHERE catalog_product_id=$1",[product]);
    await expect(serviceOrder(user,id,{action:"inspect"})).rejects.toThrow();
  },20000);
  it("requires consent, excludes other owners, redacts tokens and removes without paying",async()=>{
    const id=randomUUID(),before=await getBalance(wallet);
    await query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor,vendor,token,recipient)
      VALUES ($1,$2,$3,'electricity','delivered','NGN',5000,'mock_vtu','PRIVATE',$4)`,
      [id,user,randomUUID(),{phone:"00000001234",network:"IKEDC",meterType:"prepaid"}]);
    const save={action:"save",id,consent:true};
    expect((await POST(request({...save,consent:false}))).status).toBe(400);
    const saved=await (await POST(request(save))).json();
    expect(saved.id).toBeTruthy();
    expect((await (await POST(request(save))).json()).id).toBe(saved.id);
    const list=async()=> (await GET(new Request("https://fixture.invalid?kind=electricity"))).json();
    expect(await list()).toEqual({items:[{id:saved.id,subscriber:"00000001234",network:"IKEDC",meter:"prepaid"}]});
    actor=maker;
    expect((await POST(request(save))).status).toBe(404);
    const remove={action:"remove",id:saved.id};
    expect((await POST(request(remove))).status).toBe(404);
    expect(await list()).toEqual({items:[]});
    actor=user;
    expect((await POST(request(remove))).status).toBe(200);
    expect(await list()).toEqual({items:[]});
    expect(await getBalance(wallet)).toBe(before);
  });
});
