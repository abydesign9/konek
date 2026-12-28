import {expect,it} from "vitest";
import {serviceStages,milestoneInvoices,validatePlan} from "./stages";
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

const plan=[{amount:70,label:"Deposit",due:"2028-02-28"},{amount:20,label:"Draft",due:"2028-02-29"},{amount:10,label:"Handover",due:"2028-03-01"}];
it("requires whole minor units, the agreed deposit, a complete allocation and increasing calendar dates",()=>{
  const test=(rows=plan,total=100,deposit=70)=>validatePlan(rows,total,deposit,"2028-02-28");
  test();
  for(const change of [{amount:0},{amount:20.2},{amount:21},{amount:19},{label:" DEPOSIT "},{label:"  "},
    {label:"a".repeat(65)},{label:"two\nlines"},{due:"2028-02-30"},{due:plan[0].due},{due:"2027-02-01"}]){
    expect(()=>test([plan[0],{...plan[1],...change},plan[2]])).toThrow();
  }
  expect(()=>test(plan,100,60)).toThrow();
  expect(()=>test(plan,100,100)).toThrow();
  expect(()=>test([plan[0]],70)).toThrow();
  expect(()=>test(Array(13).fill(plan[0]))).toThrow();
});

it("reconciles 2–12 milestones down to each service, tax, commission and discount penny",()=>{
  const lines=[{item:"a",name:"Brief",unit:"day",price:300,quantity:2,discount:1},
    {item:"b",name:"Artwork",unit:"day",price:103,quantity:1,discount:2}];
  for(const discount of [0,93,699,700]){
    const net=700-discount,tax=portion(net,750),total=net+tax+25;
    const body:Body={issuer:"",company:"",brand:"",registration:"",contact:"",address:"",email:"",
      template:"Classic",accent:"",terms:"",notes:"",reference:"",lines,commission:875,agent:"",
      subtotal:700,net,discount,taxRate:750,tax,delivery:12,extra:13,deposit:0};
    for(let n=2;n<=12;n++){
      const rows=Array.from({length:n},(_,i)=>({amount:i===1?total-n+1:1,label:"Part "+i,due:"2028-03-"+String(i+1).padStart(2,"0")}));
      const parts=milestoneInvoices(body,total,"Q-123",rows,"2028-02-01").map(x=>x.snapshot);
      expect(parts.map(b=>b.total)).toEqual(rows.map(r=>r.amount));
      for(const k of ["net","subtotal","tax","delivery","extra","discount"] as const)
        expect(parts.reduce((sum,b)=>sum+b[k],0)).toBe(body[k]);
      for(const [i,line] of lines.entries())
        expect(parts.reduce((sum,b)=>sum+b.lines[i].price,0)).toBe(line.quantity*line.price-line.discount);
      for(const part of parts){
        expect(part.net+part.tax+part.delivery+part.extra).toBe(part.total);
        expect(part.lines.reduce((sum,l)=>sum+l.price,0)).toBe(part.subtotal);
        expect(part.subtotal-part.discount).toBe(part.net);
        expect(part.deposit).toBe(0);
      }
      expect(parts.reduce((sum,b)=>sum+b.stageCommission!,0)).toBe(portion(net,875));
    }
  }
});
