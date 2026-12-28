import type {Pool} from "pg";
import {check,integer} from "./math";
import {testAccess} from "@/lib/registration/testing";

type Entry={reference:string;amount:number;reverses:string|null;created_at:string};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);

// The caller holds the original, unexpired invoice row lock. Each tester
// has a separate projection. No financial record is updated on this path.
export async function checkout(db:Pick<Pool,"query">,invoice:{company:string;id:string;owner_id:string;eligible:boolean},tester:string|null,balance:number,command?:unknown){
 const eligible=tester && (invoice.eligible||invoice.owner_id===tester) &&
   await testAccess(async(sql,...params)=>(await db.query(sql,params)).rows[0],tester);
 if(!eligible){check(command===undefined,"Test checkout unavailable.",403);return;}
 const params=[invoice.company,invoice.id,tester];
 const read=async()=>(await db.query<Entry>(`SELECT reference,amount::float8,reverses,created_at FROM raviion_demo.invoice_events
   WHERE company=$1 AND document=$2 AND tester=$3 ORDER BY sequence_no`,params)).rows;
 const remaining=(history:Entry[])=>balance-history.reduce((n,e)=>n+(e.reverses?-e.amount:e.amount),0);
 let events=await read();
 if(command!==undefined){
   check(command&&typeof command==="object"&&!Array.isArray(command));
   const {reference,amount,reverses,expected}=command as Record<string,unknown>;
   check(uuid(reference)&&(reverses===null||uuid(reverses)));
   const n=integer(amount,9e12,1);
   const prior=events.find(e=>e.reference===reference);
   if(prior)check(prior.amount===n&&prior.reverses===reverses,"Reference conflict.",409);
   else{
     check(expected===remaining(events),"Test balance changed.",409);
     if(reverses)check(events.some(e=>e.reference===reverses&&!e.reverses&&e.amount===n)&&!events.some(e=>e.reverses===reverses),"Select a current receipt.",409);
     else check(n<=remaining(events),"Test payment exceeds the outstanding amount.",409);
     await db.query(`INSERT INTO raviion_demo.invoice_events(company,document,tester,reference,amount,reverses)
       VALUES($1,$2,$3,$4,$5,$6)`,[...params,reference,n,reverses]);
     events=await read();
   }
 }
 const difference=remaining(events);
 return {balance:Math.max(0,difference),excess:Math.max(0,-difference),events};
}
