import {developmentAdapter} from "@/lib/payments/development";
import {simulationAllowed} from "@/lib/security/programmes";
import {check} from "@/lib/books/math";
import {randomUUID} from "node:crypto";

// Only a protected preview can opt into this stand-alone test data path.
// Do not route these events through provider, wallet, KYC or ledger services.
export function previewRequested(){
 const e=process.env;
 return e.VERCEL_ENV==="preview" && e.APP_ENV==="prelaunch" && e.CAC_TEST_MODE==="true" &&
   e.ENABLE_MOCKS==="false" && e.KONEK_PROVIDER_DISABLED==="true" && e.KONEK_PROGRAMME_REVOKED==="true";
}
export async function testAccess(one:(s:string,...args:unknown[])=>Promise<unknown>,user:string){
 if(simulationAllowed())return !!await one("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AND current_setting('listen_addresses')=''");
 if(!previewRequested())return false;
 return !!await one(`SELECT 1 FROM assisted.test_access t JOIN users u ON t.user_id=u.id
   WHERE current_user='konek_preview02' AND current_database()='neondb'
   AND u.id=$1 AND u.status='active' AND u.email LIKE '%@example.invalid' AND t.expires_at>now()`,user);
}

export function testCharge(input:Record<string,unknown>,total:number,current:string){
 check(input.consent===true && input.amount===total && total>0,"Review the quoted amount again.");
 check(current==="Unpaid"||current==="Failed","Refresh the payment status before trying again.",409);
 if(input.adapter!==undefined){
   const adapter=developmentAdapter(input.adapter);
   check(input.outcome===undefined,"Choose a test instrument only.");
   const state=adapter.start(input.scenario);
   const result=state==="confirmed"?"Confirmed":state==="pending"?"Pending":"Failed";
   return {result,reference:"TEST-"+adapter.method.toUpperCase()+"-"+randomUUID()};
 }
 // Preserve requests from clients that predate the instrument chooser.
 const result=input.outcome;
 check(result==="Confirmed"||result==="Pending"||result==="Failed","Select a test outcome.");
 return {result,reference:"TEST-"+randomUUID()};
}
