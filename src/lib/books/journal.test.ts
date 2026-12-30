import {expect,it} from "vitest";
import {compareStatement,journal} from "./journal";
it("compares both sides without consuming duplicates or reversing signs",()=>{
 const a={day:"2026-01-12",currency:"NGN",amount:500,reference:"one"},b={...a,reference:"two"};
 expect(compareStatement([a],[a])[0].status).toBe("Matched");
 expect(compareStatement([a,a],[a,b]).map(x=>x.status)).toEqual(["Duplicate statement reference","Duplicate statement reference","Missing from statement"]);
 for(const [change,status] of [[{currency:"USD"},"Currency mismatch"],[{amount:-500},"Wrong direction"],[{amount:5},"Amount mismatch"],[{day:"2026-01-13"},"Date mismatch"],[{reversed:true},"Reversed"]] as const)
   expect(compareStatement([a],[{...a,...change}])[0].status).toBe(status);
});

it("balances equity after capital and expense entries and isolates currencies",()=>{
 const a={id:"1",created_at:"2026-01-01",amount:500,currency:"NGN",memo:"capital",debit:"Bank",credit:"Owner capital"};
 const data={documents:[],movements:[],items:[]} as unknown as Parameters<typeof journal>[0];
 expect(journal(data,"NGN",[a,{...a,currency:"USD"},{...a,id:"2",amount:100,debit:"General expenses",credit:"Bank"}])).toMatchObject({
   assets:400,liabilities:0,equity:400,profit:-100,debit:600,credit:600,issues:[]
 });
});
