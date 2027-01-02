import {expect,it} from "vitest";
import {countries} from "./countries";
import {cost,findProduct,products} from "./products";
it("round trips the published plans and rejects other services",()=>{
 expect(new Set(countries.map(c=>c.code)).size).toBe(249);
 const plans=countries.flatMap(c=>products("esim",c.code));
 expect(plans.length).toBeGreaterThan(100);
 for(const p of plans){
  expect(findProduct("esim",p.id)).toEqual(p);
  expect(findProduct("fees",p.id)).toBeUndefined();
  expect(cost(p,{EUR:1600,USD:1500,GBP:2000,spread:0})).toBeGreaterThan(0);
 }
 expect(cost(products("data","NG")[0])).toBe(10000);
 expect(cost(products("fees","GB")[0],{EUR:1600,USD:1500,GBP:2000,spread:0})).toBe(15000000);
});
