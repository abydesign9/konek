import {expect,it} from "vitest";
import {collectionsDue,linkedInvoice} from "./collectionsDue";
const d={id:"a",number:"INV-1",currency:"NGN",kind:"invoice" as const,state:"issued",paid:200,credited:100,total:1000,due:"2026-12-30",disputed:false,body:{contact:"Buyer"}};
it("splits open balances by UTC day and across a year boundary",()=>{
 const groups=collectionsDue([d,{...d,due:"2026-12-31"},{...d,due:"2027-01-07",disputed:true},{...d,due:"2027-01-08"}],"NGN","2026-12-31");
 expect(groups.map(g=>g.amount)).toEqual([700,700,700]);
 expect(groups[2].rows[0].disputed).toBe(true);
});
it("excludes settled, draft and unrelated records",()=>{
 const rows=collectionsDue([{...d,paid:900},{...d,state:"draft"},{...d,kind:"bill"},{...d,currency:"USD"},{...d,due:""}],"NGN","2026-12-31");
 expect(rows.every(g=>!g.count)).toBe(true);
});
it("limits customer details without truncating the total",()=>{
 const rows=Array.from({length:8},(_,i)=>({...d,number:String(8-i)}));
 const [late]=collectionsDue(rows,"NGN","2026-12-31");
 expect([late.count,late.amount,late.rows.length,late.rows[0].number]).toEqual([8,5600,5,"1"]);
});

it("routes only to invoices in the visible records with matching currency and branch",()=>{
  const params=new URLSearchParams({invoice:"a",currency:"NGN",branch:"North"});
  const visible={...d,branch:"North"};
  expect(linkedInvoice([visible],params)).toBe("a");
  expect(linkedInvoice([],params)).toBeUndefined();
  expect(linkedInvoice([{...visible,kind:"expense"},{...visible,currency:"USD"},{...visible,branch:"West"}],params)).toBeUndefined();
});
