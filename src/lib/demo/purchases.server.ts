import {query} from "@/lib/db";
import {consumerCheckoutAllowed} from "@/lib/security/programmes";
import {findProduct} from "./products";
import {type Action} from "./catalog";
import {walletCodes} from "./exchange";

const purchases:Action[]=["airtime","data","electricity","cable","betting","exam","gift","router",
 "international","roaming","tuition","fees","call","market","esim","renew","run","spend"];
const repeat={airtime:"airtime",data:"data",electricity:"electricity",cable:"cable",betting:"betting",international:"intl_topup"} as const;
type Recent={action:keyof typeof repeat;amount:string;ending:string;selection:string|null;plan:string|null};

// Read only through the revision shown in the balance hero. Never price a new
// payment from a historic debit, or expose a private command to the browser.
export async function personalPurchases(owner:string,revision:number){
 if(!consumerCheckoutAllowed())throw Error("Test checkout unavailable");
 const {rows:[result]}=await query<{totals:Record<string,string>|null;recent:Recent[]|null}>(`
 WITH purchases AS (
   SELECT revision, receipt->>'action' AS action,receipt->>'currency' AS currency,
     receipt->>'amount' AS amount,receipt->>'at' AS stamp,command->>'ending' AS ending,
     command->>'selection' AS selection,command->>'planId' AS plan,receipt->>'billCurrency' AS bill
   FROM raviion_demo.activity
   WHERE owner_id=$1 AND area='personal' AND revision <= $2
     AND receipt->>'status'='confirmed' AND receipt->>'action'=ANY($3::text[])
     AND receipt->>'currency'=command#>>'{payment,payFrom}'
     AND (command->'walletRecord'->(receipt->>'currency')->>0)::bigint
       - (command->'walletRecord'->(receipt->>'currency')->>1)::bigint=(receipt->>'amount')::bigint
     AND (receipt->>'amount')::bigint>0
 ), totals AS (
   SELECT currency,sum(amount::bigint)::text AS spent FROM purchases
   WHERE left(stamp,7)=to_char(now() AT TIME ZONE 'UTC','YYYY-MM') GROUP BY currency
 ), recent AS (
   SELECT DISTINCT ON (action,ending,selection,plan) action,ending,selection,plan,amount,revision
   FROM purchases WHERE action=ANY($4::text[]) AND ending ~ '^[0-9]{4}$' AND currency='NGN' AND bill='NGN'
   ORDER BY action,ending,selection,plan,revision DESC
 )
 SELECT (SELECT jsonb_object_agg(currency,spent) FROM totals) AS totals,
 (SELECT jsonb_agg(r ORDER BY revision DESC) FROM (SELECT * FROM recent ORDER BY revision DESC LIMIT 4) r) AS recent`,
 [owner,revision,purchases,Object.keys(repeat)]);
 const totals=Object.fromEntries(walletCodes.map(code=>{
   const value=Number(result.totals?.[code]??0);
   if(!Number.isSafeInteger(value))throw Error("Invalid purchase total");
   return [code,value];
 }));
 const recent=(result.recent??[]).map(({action,amount,ending,selection,plan})=>({
   type:repeat[action],amount_minor:amount,
   recipient:{phone:"•••• "+ending,network:selection||findProduct(action,plan??undefined)?.label||action}
 }));
 return {totals,recent};
}
