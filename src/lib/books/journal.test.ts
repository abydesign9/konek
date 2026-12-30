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

it("keeps a partly collected service invoice, operating expense and owner capital separate by currency",()=>{
 const currencies=["NGN","USD"];
 const documents=currencies.flatMap(currency=>{
   const common={currency,state:"issued",issued:"2026-12-02",delivery:"delivered"};
   return [
     {...common,id:currency+"1",number:"INV-"+currency,kind:"invoice",total:3000000,paid:2000000,
       body:{contact:"Example studio",net:3000000,subtotal:3000000,delivery:0,extra:0,commission:0,
         lines:[{item:"service",price:3000000,quantity:1,discount:0}]}},
     {...common,id:currency+"2",number:"EXP-"+currency,kind:"expense",total:500000,paid:500000,
       body:{contact:"Example supplier",category:"Operating expenses"}}
   ];
 });
 const payments=documents.map(d=>({document:d.id,amount:d.paid,receipt_no:"PAY-"+d.id,created_at:"2026-12-03"}));
 const desk={documents,payments,credits:[],refunds:[],movements:[],items:[]} as unknown as Parameters<typeof journal>[0];
 const adjustments=currencies.map(currency=>({currency,id:"OPEN-"+currency,amount:10000000,created_at:"2026-12-01",memo:"Owner contribution",debit:"Cash",credit:"Owner capital"}));
 for(const currency of currencies){
   const book=journal(desk,currency,adjustments);
   expect(book.issues).toEqual([]);
   expect(book.debit).toBe(book.credit);
   expect(book).toMatchObject({assets:12500000,profit:2500000,liabilities:0,equity:12500000});
   expect(Object.fromEntries(book.balances)).toMatchObject({Cash:11500000,Receivables:1000000});
   expect(book.lines.every(row=>row.ref.includes(currency))).toBe(true);
 }
});
