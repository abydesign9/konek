import {afterEach,expect,it,vi} from "vitest";
import {candidates,runMock,RouteUnavailable} from "./partners.server";
import type {Action} from "./catalog";

afterEach(()=>vi.unstubAllEnvs());
const examples:Record<keyof typeof candidates,Action>={
 accounts:"convert",virtual:"virtual",local:"send",payout:"abroad",collection:"fund",
 cards:"issue",education:"tuition",esim:"esim",utilities:"electricity",airtime:"data",
 internationalTopup:"international",internal:"schedule"
};
for(const role of Object.keys(examples) as (keyof typeof candidates)[]){
 for(const partner of candidates[role])it(role+" with "+partner+" never calls a network",()=>{
  vi.stubEnv("RAVIION_MOCK_"+role.toUpperCase(),partner);
  const http=vi.spyOn(globalThis,"fetch").mockRejectedValue(new Error("Offline"));
  try{
   const input={action:examples[role],method:"wallet" as const,amount:100,currency:"EUR" as const};
   const result=runMock(input,"test");
   expect(result.trace).toMatchObject({mode:"mock",role,partner,status:"confirmed"});
   expect(runMock(input,"test")).toEqual(result);
   expect(http).not.toHaveBeenCalled();
  }finally{http.mockRestore();}
 });
}
it("keeps pending deposits pinned to their original institution",()=>{
 const input={action:"fund",method:"transfer",scenario:"pending",currency:"GBP",amount:500} as const;
 const {trace}=runMock(input,"first");
 expect(trace.status).toBe("pending");
 vi.stubEnv("RAVIION_MOCK_VIRTUAL","nomba");
 expect(runMock(input,"second").trace.partner).toBe("nomba");
 const receive={...input,scenario:"receive"};
 expect(runMock(receive,"third",trace).trace).toEqual({...trace,status:"confirmed"});
 expect(()=>runMock({...receive,amount:999},"third",trace)).toThrow(RouteUnavailable);
 expect(()=>runMock({...receive,currency:"USD"},"third",trace)).toThrow(RouteUnavailable);
 expect(runMock({...receive,scenario:"reject"},"third",trace).status).toBe("failed");
});
it("rejects incompatible configuration without echoing its value",()=>{
 vi.stubEnv("RAVIION_MOCK_CARDS","paystack");
 expect(()=>runMock({action:"issue",method:"wallet",amount:0,currency:"NGN"},"id")).toThrow(/^Test service unavailable\.$/);
});
