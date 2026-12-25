import type {Client} from "./access";
import {ensure} from "./rules";
import {requireSimulation} from "@/lib/security/programmes";
export async function policy(c:Client,company:string,service:string){
 requireSimulation();
 const row=(await c.query(`SELECT version,ceiling,fee,enabled,notice FROM ops_policies WHERE company=$1 AND service=$2
  AND state='approved' AND cohort='internal' ORDER BY version DESC LIMIT 1 FOR SHARE`,[company,service])).rows[0];
 return {version:Number(row?.version??0),ceiling:Number(row?.ceiling??1000000000),fee:Number(row?.fee??(service==="payroll"?5000:0)),enabled:row?.enabled??true,notice:String(row?.notice??"Internal simulation only")};
}
export async function checkScope(c:Client,company:string,service:string){
 const scope=service==="invoice_api"?"invoices":service;
 await c.query("SELECT pg_advisory_xact_lock_shared(hashtextextended($1,0))",["scope:"+company]);
 const blocked=await c.query("SELECT 1 FROM ops_restrictions WHERE company=$1 AND released_by IS NULL AND restriction IN ('all',$2)",[company,scope]);
 ensure(!blocked.rowCount&&(await policy(c,company,scope)).enabled,"New activity paused. Existing records remain available.");
}
