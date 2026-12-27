import {it,expect,vi,afterEach} from "vitest";
import {outcome,validAirtime,requestId,airtimeLive} from "./vtpass";
import type {PurchaseParams} from "./types";

const p:PurchaseParams={reference:"eab50dae-f71d-463c-80ad-f10a3b856a2c",serviceType:"airtime",network:"MTN",phone:"08011111111",currency:"NGN",amountMinor:10000};
const ref=requestId(p.reference,new Date("2026-12-27T23:32:45Z"));
const tx={product_name:"MTN Airtime VTU",unique_element:p.phone,amount:"100",status:"delivered",transactionId:"1234567"};
const result=(details:Partial<typeof tx>,code="000",request=ref)=>outcome({code,requestId:request,content:{transactions:{...tx,...details}}},ref,p,true).status;
afterEach(()=>vi.unstubAllEnvs());
it("requires the production opt-in, explicit mock separation, both keys and active service",()=>{
 vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("VTPASS_AIRTIME","live");vi.stubEnv("ENABLE_MOCKS","false");
 vi.stubEnv("KONEK_PROVIDER_DISABLED","false");vi.stubEnv("KONEK_PROGRAMME_REVOKED","false");
 vi.stubEnv("VTPASS_API_KEY","fixture");vi.stubEnv("VTPASS_SECRET_KEY","");
 expect(airtimeLive()).toBe(false);
 vi.stubEnv("VTPASS_SECRET_KEY","fixture");expect(airtimeLive()).toBe(true);
 for(const flag of ["KONEK_PROVIDER_DISABLED","KONEK_PROGRAMME_REVOKED","ENABLE_MOCKS"]){
   vi.stubEnv(flag,"true");expect(airtimeLive()).toBe(false);vi.stubEnv(flag,"false");
 }
 vi.stubEnv("VERCEL_ENV","preview");expect(airtimeLive()).toBe(false);
});
it("matches recipient, request, operator, amount and final status before settling",()=>{
 expect(ref.slice(0,12)).toBe("202612280032");
 expect(result({})).toBe("delivered");
 for(const override of [{amount:"1"},{unique_element:"00000000000"},{status:"pending"},{product_name:"Glo Airtime VTU"},{transactionId:""}])expect(result(override)).toBe("pending");
 expect(result({},"000","wrong")).toBe("pending");
 expect(result({},"099")).toBe("pending");
 expect(result({},"014")).toBe("pending");
 expect(result({status:"failed"},"016")).toBe("failed");
 for(const network of ["MTN","Airtel","Glo","9mobile"])expect(validAirtime({...p,network})).toBe(true);
 for(const change of [{network:"bad"},{amountMinor:10001},{currency:"USD"},{phone:"00000000000"}])expect(validAirtime({...p,...change})).toBe(false);
});
