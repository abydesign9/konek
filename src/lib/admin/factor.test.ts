import {expect,it} from "vitest";
import {matchingCounter} from "./factor";
it("matches the six-digit suffix of the RFC 6238 test vector and rejects stale codes",()=>{
  const seed=Buffer.from("12345678901234567890");
  expect(matchingCounter(seed,"287082",59000)).toBe(1);
  expect(matchingCounter(seed,"287082",150000)).toBeNull();
  expect(matchingCounter(seed,"",59000)).toBeNull();
});
