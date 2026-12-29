import {it,expect} from "vitest";
import {reportFile} from "./presentation";
it("keeps each filtered record once across paginated slides and the document, escaping untrusted cells",()=>{
 const rows=[["Sales and margin","Lagos","NGN"],...Array.from({length:22},(_,i)=>["INV-"+String(i).padStart(3,"0"),"<img src=x>",i])];
 for(const format of ["slides","document"] as const){
   const html=reportFile(rows,format);
   expect(html).toContain("Sales and margin · Lagos · NGN");
   expect(html.match(/<section>/g)).toHaveLength(format==="slides"?4:1);
   expect(html.match(/<tr>/g)).toHaveLength(22);
   expect(html).not.toContain("<img");expect(html).toContain("&lt;img");
   for(const [ref] of rows.slice(1))expect(html.split(String(ref))).toHaveLength(2);
 }
});

import {buyerInvoice} from "./presentation";
import type {Doc} from "./model";
it("exports only the approved buyer fields with repeating A4 headings and grouped totals",()=>{
 const d={kind:"invoice",state:"issued",currency:"NGN",number:"INV-2",paid:0,total:84000,body:{
   company:"Seller",paymentTerms:"Bank 4019",notes:"PRIVATE-NOTES",contact:"PRIVATE-CONTACT",subtotal:84000,
   lines:Array.from({length:84},(_,i)=>({name:"<&>"+i+"x".repeat(200),price:1000,quantity:1,discount:0,cost:"PRIVATE-COST"}))
 }} as unknown as Doc;
 const html=buyerInvoice(d);
 expect(html).not.toContain("PRIVATE");expect(html).toContain("&lt;&amp;&gt;83");
 for(const value of ["Bank 4019","table-header-group","break-inside:avoid","overflow-wrap:anywhere","size:A4","Balance due"])expect(html).toContain(value);
 expect(()=>buyerInvoice({...d,state:"draft"})).toThrow();
});

it("follows quotation revisions in order without crossing invoices, customers or cycles",async()=>{
 const {quoteHistory}=await import("./presentation");
 const a={id:"a",source:"",contact:"studio",currency:"NGN",kind:"quote"};
 const b={...a,id:"b",source:"a"},c={...a,id:"c",source:"b"};
 const rows=[c,b,a,{...b,id:"d",source:"c",kind:"invoice"},{...b,id:"e",source:"c",contact:"other"}];
 expect(quoteHistory(b,rows)).toEqual([a,b,c]);
 expect(quoteHistory(a,rows)).toEqual([a,b,c]);
 expect(quoteHistory(c,rows)).toEqual([a,b,c]);
 expect(quoteHistory(b,[b,{...a,source:"b"}])).toHaveLength(2);
});
