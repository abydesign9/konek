import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { query } from "@/lib/db";
import { setPin } from "@/lib/auth/pin";
import { GET as status } from "@/app/api/purchases/[txnId]/route";
import { POST as bill } from "@/app/api/purchases/[txnId]/token/route";
import { GET as usage } from "@/app/api/esim/[txnId]/usage/route";
import { GET as legacy, POST as activate } from "@/app/api/esim/[txnId]/activation/route";

const owner=randomUUID(), other=randomUUID(), esim=randomUUID(), electricity=randomUUID();
let actor:string|null=null;
vi.mock("@/lib/auth/session",()=>({getSessionUserId:async()=>actor}));
const params=(txnId:string)=>({params:{txnId}});
const request=(pin="4829")=>new NextRequest("https://fixture.invalid",{method:"POST",body:JSON.stringify({pin})});
describe.skipIf(!process.env.DATABASE_URL)("protected delivery",()=>{
  beforeAll(async()=>{
    for(const id of [owner,other]) {
      await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Synthetic',5,'verified',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
      await setPin(id,"4829");
    }
    for(const [id,kind] of [[esim,"esim"],[electricity,"electricity"]]) {
      await query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor,vendor,token,recipient)
        VALUES ($1,$2,$3,$4,'delivered','NGN',10000,'mock_vtu',$5,'{}')`,[id,owner,"test-"+id,kind,"fixture-"+id]);
    }
  },30000);
  it("denies legacy, unauthenticated, cross-account, wrong PIN and wrong service access",async()=>{
    expect((await legacy()).status).toBe(405);
    expect((await activate(request(),params(esim))).status).toBe(401);
    actor=other;
    expect((await bill(request(),params(electricity))).status).toBe(404);
    expect((await activate(request(),params(esim))).status).toBe(404);
    actor=owner;
    expect((await activate(request("5938"),params(esim))).status).toBe(403);
    expect((await bill(request(),params(esim))).status).toBe(404);
  },30000);
  it("redacts status and usage and returns the original bill without another order",async()=>{
    actor=owner;
    for(const response of [await status(request(),params(electricity)),await usage(request(),params(esim))]){
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(await response.text()).not.toContain("fixture-");
    }
    for(let i=0;i<2;i++){
      const response=await bill(request(),params(electricity));
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(await response.json()).toEqual({token:"fixture-"+electricity});
    }
    actor=other;
    for (const meta of [{meterType:"postpaid"},{businessAccountId:"fixture"}]) {
      const restricted=randomUUID();
      await query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor,vendor,token,recipient)
        VALUES ($1,$2,$3,'electricity','delivered','NGN',10000,'mock_vtu',$4,$5)`,[restricted,other,"test-"+restricted,"fixture-"+restricted,meta]);
      expect((await bill(request(),params(restricted))).status).toBe(404);
    }
    actor=owner;
    expect((await query("SELECT id FROM transactions WHERE user_id=$1",[owner])).rowCount).toBe(2);
  },30000);
  it("checks activation, expiry, revocation and pending delivery",async()=>{
    actor=owner;
    const response=await activate(request(),params(esim));
    expect((await response.json()).qrPayload).toContain("fixture-"+esim);
    await query("UPDATE esims SET expires_at=now()-interval '1 day' WHERE txn_id=$1",[esim]);
    expect((await activate(request(),params(esim))).status).toBe(409);
    await query("UPDATE esims SET expires_at=NULL,status='revoked' WHERE txn_id=$1",[esim]);
    expect((await activate(request(),params(esim))).status).toBe(409);
    await query("UPDATE transactions SET status='pending_vendor' WHERE id=$1",[electricity]);
    expect((await bill(request(),params(electricity))).status).toBe(409);
    expect((await bill(request(),params(electricity))).status).toBe(429);
  },30000);
});
