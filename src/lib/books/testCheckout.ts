import type {Pool} from "pg";
import {check,integer} from "./math";
import {syntheticBooks} from "./synthetic";
import {testAccess} from "@/lib/registration/testing";

import {developmentAdapter,type TestMethod,type TestResult} from "@/lib/payments/development";

type Entry={adapter:TestMethod;outcome:TestResult;resolves:string|null;reference:string;amount:number;reverses:string|null;created_at:string};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);

// The caller holds the original, unexpired invoice row lock. Each tester
// has a separate projection. No financial record is updated on this path.
export async function checkout(db:Pick<Pool,"query">,invoice:{company:string;id:string;owner_id:string;eligible:boolean},tester:string|null,balance:number,command?:unknown,guest=false){
 const eligible=guest?tester&&await syntheticBooks(db):tester && (invoice.eligible||invoice.owner_id===tester) &&
   await testAccess(async(sql,...params)=>(await db.query(sql,params)).rows[0],tester);
 if(!eligible){check(command===undefined,"Test checkout unavailable.",403);return;}
 const params=[invoice.company,invoice.id,tester];
 const table=guest?"raviion_demo.guest_invoice_events":"raviion_demo.invoice_events";
 const read=async()=>(await db.query<Entry>(`SELECT adapter,outcome,resolves,reference,amount::float8,reverses,created_at FROM `+table+`
   WHERE company=$1 AND document=$2 AND tester=$3 ORDER BY sequence_no`,params)).rows;
 const remaining=(history:Entry[])=>balance-history.reduce((n,e)=>e.outcome!=="confirmed"?n:n+(e.reverses?-e.amount:e.amount),0);
 const pending=(history:Entry[])=>history.find(e=>e.outcome==="pending"&&!history.some(x=>x.resolves===e.reference));
 let events=await read();
 if(command!==undefined){
   check(command&&typeof command==="object"&&!Array.isArray(command));
   const input=command as Record<string,unknown>;
   check(Object.keys(input).every(k=>["reference","amount","reverses","expected","adapter","scenario","resolves"].includes(k)),
     "Unexpected test payment fields.");
   const {reference,amount,reverses,expected,scenario}=input;
   const resolves=input.resolves??null;
   check(uuid(reference)&&(reverses===null||uuid(reverses))&&(resolves===null||uuid(resolves))&&!(reverses&&resolves));
   const n=integer(amount,9e12,1);
   const original=reverses?events.find(e=>e.reference===reverses):undefined;
   const adapter=developmentAdapter(input.adapter??original?.adapter??"wallet");
   const outcome=resolves?adapter.resolve?.(scenario):reverses?"confirmed":adapter.start(scenario);
   check(outcome&&(!reverses||scenario===undefined),"Invalid test operation.");
   const prior=events.find(e=>e.reference===reference);
   if(prior)check(prior.amount===n&&prior.reverses===reverses&&prior.resolves===resolves&&prior.adapter===adapter.method&&
     prior.outcome===outcome,"Reference conflict.",409);
   else{
     check(expected===remaining(events),"Test balance changed.",409);
     const open=pending(events);
     if(resolves){
       check(open&&open.reference===resolves&&open.amount===n&&open.adapter===adapter.method,"Transfer unavailable.",409);
       check(outcome==="failed"||n<=remaining(events),"The invoice has changed. Reject this test transfer.",409);
     }else{
       check(!open,"Resolve the pending test transfer first.",409);
       if(reverses)check(original&&!original.reverses&&original.amount===n&&original.adapter===adapter.method&&
         original.outcome==="confirmed"&&!events.some(e=>e.reverses===reverses),"Select a current receipt.",409);
       else check(n<=remaining(events),"Test payment exceeds the outstanding amount.",409);
     }
     await db.query(`INSERT INTO `+table+`(company,document,tester,reference,amount,reverses,adapter,outcome,resolves)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[...params,reference,n,reverses,adapter.method,outcome,resolves]);
     events=await read();
   }
 }
 const difference=remaining(events);
 return {guest,balance:Math.max(0,difference),excess:Math.max(0,-difference),events,pending:pending(events)};
}
