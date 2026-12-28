import {randomUUID} from "node:crypto";
import {withTransaction} from "@/lib/db";
import {syntheticBooks} from "./synthetic";
import {command} from "./service";
import {today} from "./model";
import {simulationAllowed} from "@/lib/security/programmes";

// One outstanding cycle per opted-in series per tick. The normal generation
// transaction rechecks membership, customer details, pause state and cycle.
export async function runAutomaticInvoices(){
 const result={issued:0,blocked:0};
 if(!simulationAllowed()||process.env.BUSINESS_BOOKS!=="true")return result;
 const jobs=await withTransaction(async db=>{
   if(!await syntheticBooks(db))return [];
   return (await db.query(`SELECT d.company,d.id,d.auto_issuer AS actor,d.next_issue::text AS cycle,
      ($1::date+d.auto_due_days)::text AS due
    FROM business_books.documents d JOIN business_books.config c ON d.company=c.company
    WHERE d.auto_issuer IS NOT NULL AND d.repeat_state='active' AND d.kind='invoice'
      AND d.state='issued' AND d.next_issue<=$1::date AND c.plan='standard'
      AND NOT EXISTS(SELECT 1 FROM business_books.generation_failures f
        WHERE f.company=d.company AND f.series=d.id AND f.cycle=d.next_issue)
    ORDER BY d.next_issue,d.id LIMIT 100`,[today()])).rows;
 });
 for(const job of jobs){
   try{
     await command({company:job.company,actor:job.actor},{action:"generate",automatic:true,
       id:job.id,cycle:job.cycle,due:job.due},randomUUID());
     result.issued++;
   }catch{result.blocked++;}
 }
 return result;
}
