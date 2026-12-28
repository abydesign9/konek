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

it("keeps structured person details versioned and enforces shareholder totals in hundredths",()=>{
 const field={type:"shareholders",key:"owners",label:"Shareholders",section:"Shares",personDetails:true,required:true};
 const submit=(rows:unknown,final=true)=>validate([field],{owners:JSON.stringify(rows)},final);
 const first={name:"First example",email:"owner@example.invalid",share:"33.33"};
 expect(JSON.parse(submit([first,{name:"Second example",share:"66.67"}]).owners)[0]).toMatchObject(first);
 expect(()=>submit([first])).toThrow("100");
 expect(submit([first],false).owners).toContain("33.33");
 expect(()=>submit([{...first,share:"100",email:"broken"}])).toThrow();
 expect(()=>submit([{...first,share:"100",password:"never"}],false)).toThrow();
 expect(()=>submit([{...first,share:"100.001"}])).toThrow();
 expect(()=>submit(Array(31).fill(first),false)).toThrow();
 expect(()=>submit([])).toThrow();
 expect(()=>submit({})).toThrow();
 const c=initial("Test","BN");
 c.fields[0].personDetails=true;
 expect(()=>config(c,false)).toThrow();
});
it("accepts director and proprietor drafts without changing the original plain format",()=>{
 for(const type of ["directors","proprietors"]){
   const f={type,key:"people",label:"People",section:"Names"};
   expect(validate([f],{people:"One\nTwo"},true).people).toBe("One\nTwo");
   const rich={...f,personDetails:true};
   const data={people:JSON.stringify([{name:"First person",phone:"000 000 000",address:"Test address"}])};
   expect(JSON.parse(validate([rich],data,true).people)[0].address).toBe("Test address");
   expect(()=>validate([rich],{people:JSON.stringify([{share:"100"}])},false)).toThrow();
 }
});
