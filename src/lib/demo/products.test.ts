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

import {ready,type Snapshot} from "./catalog";
import {apply} from "./service";
it("accepts another catalogue purchase after installation without changing the original form",()=>{
 const plan=products("esim","GB")[0];
 const rates={USD:1500,GBP:2000,EUR:1600,spread:0};
 const cmd={action:"esim" as const,amount:cost(plan,rates)!,planId:plan.id,option:0,revision:1,rates};
 const state={balance:90000000,esim:"installed",expires:100} as Snapshot;
 expect(ready("esim",state,10)).toBe(false);
 expect(apply(state,cmd,10).next.esimPlan).toBe(plan.id);
 expect(()=>apply({...state,esim:"ready"},cmd,10)).toThrow("no longer available");
 expect(apply({...state,esim:"ready"},cmd,101).next.esimPlan).toBe(plan.id);
});
