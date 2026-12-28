import {it,expect,describe} from "vitest";
import {calculate,shareOf,parseBatch,header,batchTotals,type Rule} from "./incentive";
import {growth,workbook,alerts,insights,previous,range,reconciliation,type Filter,type Oversight} from "./intelligence";
import type {Doc,Desk} from "./model";

const invoice={kind:"invoice",state:"issued",id:"sale",contact:"buyer",currency:"NGN",delivery:"delivered",paid:350000000,
 issued:"2026-12-01",due:"2026-12-20",branch:"Ikeja",total:500000000,body:{net:500000000,subtotal:500000000,tax:0,delivery:0,extra:0,deposit:100000000,
 agent:"Ada",contact:"Buyer",commission:0,lines:[{quantity:1,price:500000000,item:"a",name:"Project",discount:0}]}} as Doc;
const rule:Rule={basis:"revenue",event:"collection",rate:500,upper:1000,target:300000000,cost:100000000,fixed:80000,item:"",customer:"",
 discount:true,tax:false,deposit:true,delivery:false,due:"2026-12-31",team:[{employee:"a",share:3333},{employee:"b",share:6667}]};
const filter:Filter={start:"2026-12-01",end:"2026-12-31",currency:"NGN",branch:"",department:"",employee:"",contact:""};
const payment={id:"p",document:"sale",reference:"abc",amount:350000000,created_at:"2026-12-20",reversed_at:"2027-01-05"};
const evidence={reference:"ABC",day:"2026-12-20",currency:"NGN",amount:payment.amount,direction:"In"};
const desk={documents:[invoice,{...invoice,id:"eu",currency:"EUR"}],payments:[payment],movements:[],refunds:[],items:[],employees:[],reminders:[],operations:{
 oversight:{units:[],views:[],inbox:{muted:[],seen:[]},lines:[evidence],exceptions:[]},cycles:[],plans:[],cardExpenses:[]}} as unknown as Desk;
describe("Commission eligibility",()=>{
 it("earns ₦175,000 with ₦75,000 remaining at 70% collection",()=>{
   expect(calculate(invoice,rule)).toMatchObject({potential:25000000,earned:17500000,remaining:7500000});
 });
 it("respects fixed, target, marginal tiers and gross profit",()=>{
   const amount=(basis:string)=>calculate(invoice,{...rule,basis,event:"invoice"}).earned;
   expect(amount("fixed")).toBe(80000);expect(amount("tiered")).toBe(35000000);expect(amount("profit")).toBe(20000000);
   expect(amount("target")).toBe(25000000);expect(calculate(invoice,{...rule,basis:"target",target:510000000}).earned).toBe(0);
 });
 it("excludes deposits and waits for full payment when selected",()=>{
   expect(calculate(invoice,{...rule,deposit:false}).earned).toBe(12500000);
   expect(calculate(invoice,{...rule,event:"full"}).earned).toBe(0);
   expect(calculate({...invoice,paid:invoice.total},{...rule,event:"full"}).earned).toBe(25000000);
 });
 it("reverses cancelled and fully credited sales and adjusts a refunded collection",()=>{
   expect(calculate({...invoice,state:"cancelled"},rule).potential).toBe(0);
   expect(calculate({...invoice,paid:0,credited:invoice.total},rule).earned).toBe(0);
   expect(calculate({...invoice,paid:300000000,credited:50000000,refunded:50000000},rule).earned).toBe(15000000);
 });
 it("uses only the eligible item and customer and applies elected charges",()=>{
   const d={...invoice,body:{...invoice.body,net:450000000,tax:30000000,delivery:20000000}};
   expect(calculate(d,{...rule,item:"a",customer:"buyer"}).eligible).toBe(450000000);
   expect(calculate(d,{...rule,delivery:true,tax:true}).eligible).toBe(500000000);
   expect(calculate(d,{...rule,discount:false}).eligible).toBe(500000000);
   expect(()=>calculate(d,{...rule,item:"b"})).toThrow();expect(()=>calculate(d,{...rule,customer:"other"})).toThrow();
 });
 it("splits each kobo once",()=>{
   for(const n of [1,2,3,100,11111111])expect(shareOf(rule,n,"a")+shareOf(rule,n,"b")).toBe(n);
 });
});
describe("Test payment imports",()=>{
 const row="TEST-STAFF,TX-01,Contractor,100.50,card";
 it("calculates the debit with individual rounded fees",()=>{
   expect(batchTotals(parseBatch(header+"\r\n"+row))).toMatchObject({sum:10050,fees:101,debit:10151});
 });
 it("rejects repeated references, duplicate rows, malformed decimals and live identifiers",()=>{
   for(const x of [row,row.replace("01","02"),row.replace("100.50","2"),row.replace("TEST-STAFF","0234500367"),row.replace("100.50","0.001")])
     expect(()=>parseBatch([header,row,x].join("\n"))).toThrow();
 });
});
describe("Reporting by date and currency",()=>{
 it("exports numbers as numbers and user input as inert, escaped strings",()=>{
   const xml=workbook([["Report","NGN"],["=A1+1 & <tax>",10.05]]);
   expect(xml).toContain('ss:Type="String">=A1+1 &amp; &lt;tax&gt;');
   expect(xml).toContain('ss:Type="Number">10.05');expect(xml).not.toContain("ss:Formula");
 });
 it("compares inclusive ranges over a leap day and a year boundary",()=>{
   expect(range("Last 7 days","2024-03-03").start).toBe("2024-02-26");
   expect(previous("2026-01-01","2026-01-03")).toEqual({start:"2025-12-29",end:"2025-12-31"});
   expect(range("Quarter to date","2026-05-12").start).toBe("2026-04-01");
 });
 it("reports a later reversal in the correct period with no new recognised sale",()=>{
   const s=insights(desk,filter);
   expect(s.totals.netSales).toBe(500000000);expect(s.cash).toBe(350000000);
   expect(s.breakdown("Customer")[0].docs).toHaveLength(1);
   const later=insights(desk,{...filter,start:"2027-01-01",end:"2027-01-31"});
   expect(later.totals.netSales).toBe(0);expect(later.cash).toBe(-350000000);
   expect(insights(desk,{...filter,branch:"Other"}).cash).toBe(0);
 });
 it("recognises just three of ten dispatched units and excludes the reserved balance",()=>{
   const sale={...invoice,paid:0,total:95000000,delivery:"partial",body:{...invoice.body,subtotal:95000000,net:95000000,
     lines:[{...invoice.body.lines[0],quantity:10,price:9500000}]}};
   const data={...desk,documents:[sale],fulfilments:[{document:"sale",quantity:3,item:"a",kind:"dispatch" as const,cost:4500000,created_at:filter.start,reference:"DN"}],
    movements:[{document:"sale",quantity:-3,item:"a",kind:"dispatch",cost:-4500000,created_at:filter.start}]};
   expect(insights({...data,documents:[{...sale,delivery:"reserved"}]},filter).totals.netSales).toBe(0);
   const summary=insights(data,filter);
   expect(summary.totals).toMatchObject({netSales:28500000,stockCost:4500000,gross:24000000});
   expect(summary.breakdown("Product")[0].amount).toBe(28500000);
 });
 it("compares delivered margin to the prior period and excludes unfulfilled orders",()=>{
   const sales={...invoice,total:370000000,paid:0,body:{...invoice.body,net:370000000}};
   const expense={...invoice,kind:"expense" as const,id:"cost",total:180000000,paid:0,body:{...invoice.body,category:"Operating"}};
   const old={...sales,issued:"2026-11-25",id:"old",total:160000000,body:{...invoice.body,net:160000000}};
   const company={...desk,documents:[sales,{...sales,id:"unfulfilled",delivery:"awaiting"},expense,old]};
   expect(insights(company,filter).totals.contribution).toBe(190000000);
   expect(insights(company,filter).missing).toBe(1);
   expect(growth(190000000,160000000)).toBe("+18.75%");
   expect(insights(company,{...filter,...previous(filter.start,filter.end)}).totals.contribution).toBe(160000000);
 });
 it("distinguishes matched, partial, reversed, duplicate and unmatched lines",()=>{
   const status=(lines:object[],reversed=false)=>reconciliation({...desk,payments:reversed?desk.payments:[{...desk.payments[0],reversed_at:null}],
    operations:{...desk.operations!,oversight:{...desk.operations!.oversight!,lines:lines as Oversight["lines"]}}})[0].status;
   expect(status([evidence])).toBe("Matched");expect(status([evidence],true)).toBe("Reversed");
   expect(status([{...evidence,amount:1}])).toBe("Partially matched");
   expect(status([evidence,evidence])).toBe("Duplicate");expect(status([{...evidence,currency:"USD"}])).toBe("Unmatched");
 });
 it("suppresses duplicate alerts and honours the member's preferences",()=>{
   const copy=structuredClone(desk);copy.payments.push(payment as typeof copy.payments[number]);
   copy.operations!.oversight!.inbox.muted=["Sales"];
   expect(alerts(copy,"2026-12-30")).toHaveLength(1);
 });
});
