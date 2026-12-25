import {requireSimulation} from "@/lib/security/programmes";

export interface BillerInput {
  serviceType:"electricity"|"cable";network:string;phone:string;
  amountMinor:number;meterType?:string;planExternalId?:string;
}
export type LookupResult={verified:true;customerName:string;feeMinor:number}|{verified:false;reason:"unavailable"|"unmatched"};

// Explicit lab outcomes. No simulated response is valid for a live adapter.
export function lookupFixture(vendor:string,input:BillerInput):LookupResult {
  requireSimulation();
  if(!["mock_vtu","mock_vtu_2"].includes(vendor)||input.phone.endsWith("8888")) return {verified:false,reason:"unavailable"};
  if(input.phone.endsWith("0000")) return {verified:false,reason:"unmatched"};
  return {verified:true,customerName:"Test account · "+input.phone.slice(-4),feeMinor:0};
}
