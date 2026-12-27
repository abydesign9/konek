import {describe,expect,it,vi,afterEach} from "vitest";
import {previewRequested,testAccess,testCharge} from "./testing";
import {sampleProof} from "./sample";
import {openDocument,sealDocument} from "./document";
import {randomBytes} from "node:crypto";

afterEach(()=>vi.unstubAllEnvs());
describe("Preview controls",()=>{
 it("requires the approved deployment type, disabled providers and a live tester grant",async()=>{
   for(const [k,v] of Object.entries({VERCEL_ENV:"preview",APP_ENV:"prelaunch",CAC_TEST_MODE:"true",ENABLE_MOCKS:"false",KONEK_PROVIDER_DISABLED:"true",KONEK_PROGRAMME_REVOKED:"true"}))vi.stubEnv(k,v);
   expect(previewRequested()).toBe(true);
   expect(await testAccess(async()=>undefined,"nobody")).toBe(false);
   expect(await testAccess(async()=>({}),"fixture")).toBe(true);
   for(const key of ["KONEK_PROVIDER_DISABLED","KONEK_PROGRAMME_REVOKED","CAC_TEST_MODE","APP_ENV","VERCEL_ENV","ENABLE_MOCKS"]){
     const value=process.env[key];
     vi.stubEnv(key,key==="VERCEL_ENV"?"production":"");
     expect(await testAccess(async()=>({}),"fixture")).toBe(false);
     vi.stubEnv(key,value);
   }
 });
 it("keeps private files bound to the case, key and metadata",async()=>{
   vi.stubEnv("PII_MASTER_KEY",randomBytes(32).toString("base64"));
   const bytes=sampleProof(),file=sealDocument("a",bytes);
   const meta={storage_key:file.key,mime:file.mime,size_bytes:bytes.length};
   expect(await openDocument("a",meta,file.payload)).toEqual(bytes);
   await expect(openDocument("b",meta,file.payload)).rejects.toThrow();
   await expect(openDocument("a",{...meta,size_bytes:10},file.payload)).rejects.toThrow();
   expect(()=>sealDocument("a",Buffer.from("%PDF-1.4\n/Launch\n%%EOF"))).toThrow();
 });
 it("requires explicit confirmation and never accepts an arbitrary payment state",()=>{
   for(const outcome of ["Refunded","Reversed","Paid"])expect(()=>testCharge({amount:10,consent:true,outcome},10,"Unpaid")).toThrow();
   expect(()=>testCharge({amount:10,outcome:"Confirmed"},10,"Unpaid")).toThrow();
 });
});
