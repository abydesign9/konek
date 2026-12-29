import {admitInvoiceRead} from "@/lib/books/trialTerms";
import {authenticateApiKey,logApiRequest} from "@/lib/business/apiKeyService";
import {Capacity,Throttled,consume,network,refusal} from "@/lib/budget";
import {withTransaction} from "@/lib/db";
import {currentAccess} from "@/lib/books/sandboxAccess";
import {syntheticBooks} from "@/lib/books/synthetic";
import {access} from "@/lib/books/service";
import {BookError} from "@/lib/books/math";
import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";

export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(req:Request){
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
  if([...params].some(([k])=>k!=="page")||params.getAll("page").length>1||!/^[1-9]\d{0,3}$/.test(params.get("page")??"1"))
    return reply({error:"Use a page between 1 and 9999."},400);
  const page=Number(params.get("page")??1);
  const rows=await withTransaction(async db=>{
   if(!await syntheticBooks(db))return null;
   const owner=(await db.query(`SELECT k.created_by FROM business_api_keys k JOIN business_accounts b
    ON b.id=k.business_account_id AND k.created_by=b.owner_user_id WHERE k.id=$1 AND b.id=$2
    AND k.status='active' AND k.mode='sandbox' AND b.kyb_status='verified' FOR SHARE OF b,k`,[auth.id,company])).rows[0];
   if(!owner)return null;
   const rights=await access(db,{actor:owner.created_by,company});
   if(rights.role!=="owner"||rights.plan!=="standard")return null;
   await db.query("SELECT 1 FROM business_books.config WHERE company=$1 FOR SHARE",[company]);
   const accessGrant=await currentAccess(db,company);
   if(accessGrant.credential!==auth.id)return null;
   if((await db.query("SELECT 1 FROM ops_restrictions WHERE company=$1 AND released_by IS NULL AND restriction IN ('all','invoices')",[company])).rowCount)return null;
   if(!await admitInvoiceRead(db,company,accessGrant.version))return "exhausted";
   return (await db.query(`SELECT number,currency,total::text AS total_minor,paid::text AS paid_minor,state,due::text
    FROM business_books.documents WHERE company=$1 AND kind='invoice' AND state<>'draft'
    ORDER BY created_at DESC,id DESC LIMIT 26 OFFSET $2`,[company,(page-1)*25])).rows;
  });
  if(rows==="exhausted")return reply({error:"Test period allowance used.",code:"period_limit"},403);
  await logApiRequest(auth.id,"GET","/api/v1/business/books/invoices",rows?200:403);
  return rows?reply({page,next:rows.length>25&&page<9999?page+1:null,invoices:rows.slice(0,25)}):reply({error:"Access unavailable."},403);
 }catch(e){
  if(e instanceof BookError)return reply({error:"Access unavailable."},403);
  return refusal(e instanceof Throttled?e:new Capacity());
 }
}
