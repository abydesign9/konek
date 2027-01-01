import {expect,it} from "vitest";
import {searchResidences} from "./residences";

it("lists distinct residence codes independently of pilot coverage",()=>{
  const rows=searchResidences("");
  expect(new Set(rows.map(row=>row.code)).size).toBe(249);
  expect(rows).toHaveLength(249);
  expect(rows.find(row=>row.code==="NG")?.flag).toBe("🇳🇬");
});
it("supports accents, punctuation, partial names and ISO codes",()=>{
  expect(searchResidences(" Cote d'Ivoire ")[0]?.code).toBe("CI");
  expect(searchResidences("nIgErIa")[0]?.code).toBe("NG");
  expect(searchResidences("gb").some(row=>row.code==="GB")).toBe(true);
  expect(searchResidences("united").length).toBeGreaterThan(2);
  expect(searchResidences("zzzz")).toEqual([]);
});
