import {admitInvoiceRead} from "@/lib/books/trialTerms";
import {authenticateApiKey,logApiRequest} from "@/lib/business/apiKeyService";
import {Capacity,Throttled,consume,network,refusal} from "@/lib/budget";
import {withTransaction} from "@/lib/db";
import {currentAccess} from "@/lib/books/sandboxAccess";
import {syntheticBooks} from "@/lib/books/synthetic";
import {access} from "@/lib/books/service";
import {BookError,currencies} from "@/lib/books/math";
import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";

import {recordScopes,type RecordScope} from "./model";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function readApi(req:Request,records:boolean){
 if(!newOrdersAllowed()||process.env.BUSINESS_BOOKS!=="true")return unavailable();
 try{
  await consume(["books-api-ip",network(req),120,60000]);
  const header=req.headers.get("authorization")??"";
  const key=/^Bearer (knk_sandbox_[\w-]{32})$/.exec(header);
  const auth=key&&await authenticateApiKey(key[1]);
  if(!auth||auth.mode!=="sandbox")return reply({error:"Invalid credential."},401);
  const company=auth.businessAccountId;
  await consume(["books-key",auth.id,60,60000],["books-tenant",company,300,60000]);
  const params=new URL(req.url).searchParams;
  const resource=params.get("resource") as RecordScope|null;
  if(records&&(!resource||!recordScopes.includes(resource)))return reply({error:"Choose one supported resource."},400);
  const filters=records?["resource","currency","page"]:["currency","view","page"];
  const currency=params.get("currency"),view=params.get("view")??"list";
  if([...params.keys()].some(k=>!filters.includes(k)||params.getAll(k).length!==1)||
    (currency!==null&&!currencies.includes(currency))||!["list","summary"].includes(view)||(view==="summary"&&params.has("page")))
    return reply({error:"Choose a supported currency and view. Only lists accept a page."},400);
  if(!/^[1-9]\d{0,3}$/.test(params.get("page")??"1"))
    return reply({error:"Use a page between 1 and 9999."},400);
  const page=Number(params.get("page")??1);
  const rows=await withTransaction(async db=>{
   if(!await syntheticBooks(db))return null;
   const owner=(await db.query(`SELECT k.created_by FROM business_api_keys k JOIN business_accounts b
    ON b.id=k.business_account_id AND k.created_by=b.owner_user_id WHERE k.id=$1 AND b.id=$2
    AND k.status='active' AND k.mode='sandbox' AND b.kyb_status='verified' FOR SHARE OF b,k`,[auth.id,company])).rows[0];
   if(!owner)return null;
   await db.query("SELECT 1 FROM business_books.config WHERE company=$1 FOR SHARE",[company]);
   const rights=await access(db,{actor:owner.created_by,company});
   if(rights.managementOnly||rights.role!=="owner"||rights.plan!=="standard")return null;
   const accessGrant=await currentAccess(db,company);
   if(accessGrant.credential!==auth.id)return null;
   if((await db.query("SELECT 1 FROM ops_restrictions WHERE company=$1 AND released_by IS NULL AND restriction IN ('all','invoices')",[company])).rowCount)return null;
   if(view==="summary"&&accessGrant.reports!==true)return null;
   if(records&&(!Array.isArray(accessGrant.records)||!accessGrant.records.includes(resource)))return null;
   if(!await admitInvoiceRead(db,company,accessGrant.version))return "exhausted";
   if(records&&resource){
    const args=[company,(page-1)*25,currency];
    if(resource==="products"||resource==="inventory"){
     const inventory=resource==="inventory";
     const cols=inventory?"quantity,reserved,quantity-reserved AS available":"kind,price::text AS price_minor";
     return (await db.query(`SELECT sku,currency,${cols} FROM business_books.items
       WHERE company=$1 AND NOT archived AND ($3::text IS NULL OR currency=$3)
       AND (NOT $4::boolean OR kind='stock') ORDER BY sku,id LIMIT 26 OFFSET $2`,[...args,inventory])).rows;
    }
    if(resource==="receipts")return (await db.query(`SELECT d.number AS invoice,d.currency,p.amount::text AS amount_minor,
       p.balance_after::text AS balance_after_minor,p.created_at FROM business_books.payments p
       JOIN business_books.documents d ON d.company=p.company AND d.id=p.document
       WHERE p.company=$1 AND p.reversed_at IS NULL AND d.kind='invoice' AND d.state='issued'
       AND ($3::text IS NULL OR d.currency=$3) ORDER BY p.created_at DESC,p.id DESC LIMIT 26 OFFSET $2`,args)).rows;
    const kind={quotations:"quote",orders:"order",purchases:"purchase",bills:"bill",expenses:"expense"}[resource];
    return (await db.query(`SELECT number,currency,total::text AS total_minor,state,due::text
      FROM business_books.documents WHERE company=$1 AND kind=$4 AND state<>'draft'
      AND ($3::text IS NULL OR currency=$3) ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET $2`,[...args,kind])).rows;
   }
   if(view==="summary")return (await db.query(`SELECT currency,state,count(*)::text AS count,
     sum(total)::text AS total_minor,sum(paid)::text AS paid_minor
     FROM business_books.documents WHERE company=$1 AND kind='invoice' AND state<>'draft'
     AND ($2::text IS NULL OR currency=$2) GROUP BY currency,state ORDER BY currency,state`,[company,currency])).rows;
   return (await db.query(`SELECT number,currency,total::text AS total_minor,paid::text AS paid_minor,state,due::text
    FROM business_books.documents WHERE company=$1 AND kind='invoice' AND state<>'draft'
    AND ($3::text IS NULL OR currency=$3)
    ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET $2`,[company,(page-1)*25,currency])).rows;
  });
  if(rows==="exhausted")return reply({error:"Test period allowance used.",code:"period_limit"},403);
  await logApiRequest(auth.id,"GET",records?"/api/v1/business/books/records":"/api/v1/business/books/invoices",rows?200:403);
  if(records&&rows)return reply({resource,page,next:rows.length>25&&page<9999?page+1:null,records:rows.slice(0,25)});
  if(rows&&view==="summary")return reply({summary:rows});
  return rows?reply({page,next:rows.length>25&&page<9999?page+1:null,invoices:rows.slice(0,25)}):reply({error:"Access unavailable."},403);
 }catch(e){
  if(e instanceof BookError)return reply({error:"Access unavailable."},403);
  return refusal(e instanceof Throttled?e:new Capacity());
 }
}
