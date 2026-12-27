import {expect,it} from "vitest";
import {serviceStages} from "./stages";
import {commission,portion} from "./math";
import type {Body} from "./model";

it("preserves every agreed component, including rounding on tiny deposits",()=>{
  const lines=[{item:"1",name:"Design",unit:"day",quantity:2,price:2500,discount:101},
    {item:"2",name:"Delivery",unit:"hour",quantity:1,price:999,discount:0}];
  const original:Body={issuer:"",company:"",brand:"",registration:"",contact:"",address:"",email:"",
    template:"Classic",accent:"",terms:"",notes:"",reference:"",lines,commission:500,agent:"",
    subtotal:5898,net:5797,discount:101,taxRate:750,tax:435,delivery:201,extra:25,deposit:1};
  const total=6458;
  for(const deposit of [1,2,3,700,3229,4521,6456,6457]){
    const [first,last]=serviceStages({...original,deposit},total,"QUO-80");
    expect(first.total).toBe(deposit);expect(last.total).toBe(total-deposit);
    for(const k of ["net","subtotal","discount","delivery","tax","extra"] as const)
      expect(first[k]+last[k]).toBe(original[k]);
    for(const stage of [first,last]){
      expect(stage.lines.reduce((n,l)=>n+l.price,0)).toBe(stage.subtotal);
      expect(stage.net+stage.tax+stage.delivery+stage.extra).toBe(stage.total);
      expect(stage.deposit).toBe(0);
    }
    const earned=[first,last].reduce((n,b)=>n+commission(b.net,b.commission,b.total!,b.total!,b.stageCommission).earned,0);
    expect(earned).toBe(portion(original.net,original.commission));
  }
  expect(()=>serviceStages({...original,deposit:total},total,"QUO-80")).toThrow();
});
