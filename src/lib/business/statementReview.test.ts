import {expect,it} from "vitest";
import {dateWindow,reviewStatement} from "./statementReview";
it("preserves exact minor units and checks intermediate as well as closing balances",()=>{
  const s={opening:"9007199254740993",entries:[{amount:"10",balance:"9007199254741003"},{amount:"-15",balance:"9007199254740988"}],closing:"9007199254740988"};
  expect(reviewStatement(s)).toEqual({credits:"10",debits:"15",net:"-5",valid:true});
  expect(reviewStatement({...s,closing:"0"}).valid).toBe(false);
  s.entries[0].balance="0";
  expect(reviewStatement(s).valid).toBe(false);
});
it("checks opening balances on periods without movements",()=>{
  expect(reviewStatement({opening:"100",closing:"100",entries:[]})).toEqual({credits:"0",debits:"0",net:"0",valid:true});
});
it("uses inclusive UTC dates across year boundaries and leap days",()=>{
  expect(dateWindow("2028-03-31","Last month")).toEqual({from:"2028-02-01",to:"2028-02-29"});
  expect(dateWindow("2027-01-02","Last month")).toEqual({from:"2026-12-01",to:"2026-12-31"});
  expect(dateWindow("2027-01-02","Last 7 days").from).toBe("2026-12-27");
  expect(dateWindow("2027-01-02","Last 30 days").from).toBe("2026-12-04");
});
