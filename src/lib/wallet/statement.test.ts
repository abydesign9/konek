import {expect,it} from "vitest";
import {postedCsv,statementRange} from "./statement";
import {decimalMinor,walletAmount} from "./amount";

it.each(["currency=JPY","currency=","currency=GBP&currency=NGN","from=2026-02-29",
  "to=12/30/2026","from=2026-01-02&to=2026-01-01"])("rejects %s",query=>{
  expect(statementRange(new URLSearchParams(query))).toBeNull();
});
it("supports one UTC day and the legacy default",()=>{
  expect(statementRange(new URLSearchParams())?.currency).toBe("NGN");
  expect(statementRange(new URLSearchParams("currency=EUR&from=2024-02-29&to=2024-02-29"))?.currency).toBe("EUR");
});
it("keeps cents exact and refuses an inconsistent closing balance",()=>{
  expect(walletAmount("9007199254740993","GBP")).toBe("£90,071,992,547,409.93");
  expect(decimalMinor(-1n)).toBe("-0.01");
  const movement={at:"2026-01-01",kind:"reservation",reference:"abc",minor:"-2000000"};
  expect(postedCsv("NGN","10000000","8000000",[movement],"today")).toContain("Closing,,NGN,,,80000.00");
  expect(postedCsv("NGN","10000000","8000001",[movement],"today")).toBeNull();
});
