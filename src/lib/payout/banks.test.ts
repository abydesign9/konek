import {it,expect} from "vitest";
import {BANKS,findBank,matchesBank} from "./banks";
it("lists a unique NGN transfer option per routing code",()=>{
 expect(BANKS.length).toBeGreaterThan(260);
 expect(new Set(BANKS.map(b=>b.code)).size).toBe(BANKS.length);
 for(const b of BANKS){expect(findBank(b.code)).toBe(b);expect(b.name.trim()).not.toBe("");}
 expect(findBank("unknown")).toBeUndefined();
});
it("finds shared codes, familiar names and leading zeroes",()=>{
 for(const [code,q] of [["100025","kongapay"],["100025","kolomoni"],["058","gt bank"],["044","044"],["50515","moniepoint"]]){
  expect(matchesBank(findBank(code)!,q)).toBe(true);
 }
});
