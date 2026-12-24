import {reviewAllows} from "@/lib/business/productReview";
import {randomUUID} from "node:crypto";
import {expect,it,vi} from "vitest";
import {query} from "@/lib/db";
import {decryptPii} from "@/lib/crypto/pii";
import {applyAsBusiness,approveBusiness,setBusinessKybStatus,AuthorityPending} from "./businessService";

it.skipIf(!process.env.DATABASE_URL)("submits once, encrypts ownership and keeps product decisions independent",async()=>{
  vi.stubEnv("PII_MASTER_KEY",Buffer.alloc(32,81).toString("base64"));
  try {
    const user=randomUUID();
    await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Fixture',1,'verified',$3)",[user,user+"@example.invalid",user.slice(0,8)]);
    const input={legalName:"Synthetic Test Ltd",regNumber:"RC123",businessType:"sme",jurisdiction:"NG",activity:"Sales",monthlyNgn:"100.01",
      directors:["Private Director"],owners:["Private Owner"],authorityRef:"TEST-CASE",products:["collections","distributions"],consent:true,authority_verified_at:"now"};
    const results=await Promise.allSettled([applyAsBusiness(user,input),applyAsBusiness(user,input)]);
    expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
    const rows=(await query("SELECT * FROM business_applications WHERE applicant_id=$1",[user])).rows;
    expect(rows).toHaveLength(1);
    const id=rows[0].business_id;
    expect(JSON.stringify(rows)).not.toContain("Private");
    expect(JSON.parse(decryptPii(rows[0].details_envelope,"business-application:"+id+":"+user))).toMatchObject({monthlyMinor:10001,owners:["Private Owner"]});
    expect(rows[0].authority_verified_at).toBeNull();
    await expect(approveBusiness(id,"test")).rejects.toBeInstanceOf(AuthorityPending);
    await expect(setBusinessKybStatus(id,"verified","test")).rejects.toBeInstanceOf(AuthorityPending);
    await query("UPDATE business_applications SET authority_evidence_id=$2,authority_verified_at=now(),authority_expires_at=now()+interval '1 hour' WHERE business_id=$1",[id,randomUUID()]);
    expect(await approveBusiness(id,"test")).toBe(true);
    expect((await query("SELECT 1 FROM business_product_reviews WHERE business_id=$1 AND status='pending'",[id])).rowCount).toBe(2);
    expect(await reviewAllows(id,"collections")).toBe(false);
    await query("UPDATE business_product_reviews SET status='approved' WHERE business_id=$1 AND product='collections'",[id]);
    expect(await reviewAllows(id,"collections")).toBe(true);
    expect(await reviewAllows(id,"distributions")).toBe(false);
    expect(await reviewAllows(id,"vendor_payments")).toBe(false);
    await query("UPDATE business_applications SET authority_verified_at=now()-interval '2 days',authority_expires_at=now()-interval '1 day' WHERE business_id=$1",[id]);
    await expect(approveBusiness(id,"test")).rejects.toBeInstanceOf(AuthorityPending);
    expect(await reviewAllows(id,"collections")).toBe(false);
  } finally {vi.unstubAllEnvs();}
});
