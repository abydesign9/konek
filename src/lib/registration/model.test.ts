import {it,expect} from "vitest";
import {config,initial,price,validate} from "./model";

it("separates statutory charges, pass-through costs and service contribution",()=>{
 const c=initial("Test","BN").costs;
 Object.assign(c,{government:10000,reservation:2000,partner:3000,paymentExpense:1000,rateBps:1000,fixed:500,discount:100,tax:200});
 expect(price(c)).toMatchObject({total:13800,government:12000,service:1600,contribution:-2400});
 expect(price({...c,passCosts:true})).toMatchObject({total:18200,service:2000,contribution:2000});
 expect(()=>price({...c,fixed:-1})).toThrow();
 expect(()=>price({...c,discount:20000})).toThrow();
});
it("validates active and conditional fields, share totals and declarations",()=>{
 const c=initial("LTD","LTD");
 expect(()=>config(c,true)).toThrow();
 c.fields.push({key:"extra",section:"Proof",label:"Details",type:"text",when:"capital",equals:"10",required:true});
 expect(()=>validate(c.fields,{capital:"10"},true)).toThrow();
 expect(validate(c.fields,{capital:"20",extra:"Ignore",shareholders:"One|40\nTwo|60"},true)).not.toHaveProperty("extra");
 expect(()=>validate(c.fields,{shareholders:"One|30\nTwo|20"},true)).toThrow();
 expect(()=>validate(c.fields,{declaration:"false"},true)).toThrow();
});
