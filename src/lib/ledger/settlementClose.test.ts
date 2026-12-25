import {it,expect} from "vitest";
import {compareSettlement} from "./settlementClose";
const line={reference:"ref",gross:50000,fee:400,net:49600,currency:"GBP",occurredAt:1};
it("requires all three sources and rejects empty closes",()=>{
  expect(compareSettlement([],[],[],2).matched).toBe(false);
  expect(compareSettlement([line],[line],[line],2).matched).toBe(true);
  expect(compareSettlement([line],[],[line,line],2).exceptions.map(e=>e.reason)).toEqual(["missing_provider","duplicate_bank"]);
});
it("blocks late, cross-currency, incorrect fee and extra statement entries",()=>{
  for (const diff of [{currency:"EUR"},{gross:50001,fee:401},{net:49601},{occurredAt:3},{reference:"other"},{gross:NaN}])
    expect(compareSettlement([line],[line],[{...line,...diff}],2).matched).toBe(false);
});
