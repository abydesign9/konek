import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";
import {authenticateApiKey,logApiRequest} from "@/lib/business/apiKeyService";
import {withTransaction} from "@/lib/db";
import {gate} from "@/lib/commerce/access";
import {checkRateLimit,clientIp} from "@/lib/rateLimit";
export async function POST(req:Request){
 if(!newOrdersAllowed())return unavailable();
 try{
  await checkRateLimit("invoiceApi:"+clientIp(req),30,60000);
  const auth=req.headers.get("authorization");
  if(!auth?.startsWith("Bearer "))return unavailable();
  const k=await authenticateApiKey(auth.slice(7));
  if(k?.mode!=="sandbox")return unavailable();
  const {reference}=await req.json();
  const row=await withTransaction(async c=>{
   await gate(c,k.businessAccountId,"invoice_api");
   return (await c.query(`SELECT i.reference,i.total,i.paid,i.returned,i.state,i.due FROM commerce_policy p
    JOIN commerce_invoices i ON i.company=p.company JOIN business_api_keys k ON k.id=p.api_key AND k.business_account_id=p.company
    WHERE p.company=$1 AND p.api_key=$2 AND k.status='active' AND k.mode='sandbox' AND i.reference=$3 AND i.state<>'draft' FOR SHARE`,[k.businessAccountId,k.id,reference])).rows[0];
  });
  await logApiRequest(k.id,"POST","/api/v1/business/invoices",row?200:404);
  return row?Response.json({...row,currency:"USD"},{headers:{"Cache-Control":"no-store"}}):unavailable();
 }catch{return unavailable();}
}
