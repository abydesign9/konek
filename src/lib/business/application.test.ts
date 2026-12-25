import {it,expect} from "vitest";
import {parseApplication} from "./application";

const sample={legalName:"Fixture Ltd",regNumber:"rc123",businessType:"sme",jurisdiction:"NG",
  activity:"Distribution",monthlyNgn:"9007199254740.99",directors:["Demo Person"],owners:["Sample Person"],
  authorityRef:"CASE-TEST",products:["distributions"],consent:true};
it("keeps exact minor units and ignores submitted approval fields",()=>{
  const app=parseApplication({...sample,approved:true,authority_verified_at:"now"});
  expect(app.details.monthlyMinor).toBe(900719925474099);
  expect(app.regNumber).toBe("RC123");
  expect(app).not.toHaveProperty("approved");
  expect(app).not.toHaveProperty("authority_verified_at");
});
it("rejects absent consent, invalid volumes, unsupported products and incomplete ownership",()=>{
  for (const bad of [{consent:false},{products:[]},{products:["unknown"]},{products:["cards","cards"]},
    {jurisdiction:"XX"},{directors:[]},{owners:[""]},{monthlyNgn:"0"},{monthlyNgn:"1e6"},{monthlyNgn:"1.001"},{authorityRef:""}])
    expect(()=>parseApplication({...sample,...bad})).toThrow();
});
