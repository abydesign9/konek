import {emailInvoice} from "@/lib/books/emailInvoice";
import {evidence} from "@/lib/books/evidence";
import {customerRecord} from "@/lib/books/customerRecords";
import {getSessionUserId} from "@/lib/auth/session";
import {boundedText,BodyLimit,Capacity,consume,refusal,Throttled} from "@/lib/budget";
import {command,read,disputeHistory} from "@/lib/books/service";
import {performanceSummary} from "@/lib/books/performance";
import {BookError} from "@/lib/books/math";

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function handle(req:Request){
  if(process.env.BUSINESS_BOOKS!=="true")return reply({error:"Business records are not enabled."},404);
  try{
    await consume(["books-service","all",1200,60000]);
  }catch(e){return refusal(e);}
  const actor=await getSessionUserId(),company=req.headers.get("x-konek-workspace");
  if(!actor)return reply({error:"Sign in again."},401);
  if(!company)return reply({error:"Choose a workspace."},403);
  try{
    if(req.method==="GET")await consume(["books-read",actor,120,60000]);
    if(req.method==="GET"){
      const params=new URL(req.url).searchParams;
      if(params.get("view")==="performance")return reply(await performanceSummary({actor,company},params));
      return reply(await read({actor,company}));
    }
    await consume(["books-write",actor,60,60000]);
    const body=await boundedText(req,2900000);
    if(body.length>2900000)return reply({error:"The document is too large."},413);
    const input=JSON.parse(body);
    if(body.length>(["importCustomers","importContacts"].includes(input?.action)?786432:input?.action==="payCycle"?240000:64000)&&!["addFile","addQuoteFile","addEvidence"].includes(input?.action))return reply({error:"The document is too large."},413);
    if(input?.action==="emailInvoice")return reply(await emailInvoice({actor,company},input));
    if(input?.action==="disputeHistory")return reply(await disputeHistory({actor,company},input.id));
    if(["addEvidence","readEvidence"].includes(input?.action))return reply(await evidence({actor,company},input));
    if(["saveTax","clearTax","addFile","readFile"].includes(input?.action))return reply(await customerRecord({actor,company},input));
    return reply(await command({actor,company},input,req.headers.get("Idempotency-Key")??""));
  }catch(e){
    if(e instanceof BookError)return reply({error:e.message},e.status);
    if(e instanceof Throttled||e instanceof Capacity)return refusal(e);
    if(e instanceof BodyLimit)return reply({error:"The document is too large."},413);
    if(e instanceof SyntaxError)return reply({error:"Invalid request."},400);
    return reply({error:"Refresh and check activity before retrying."},503);
  }
}
export const GET=handle;
export const POST=handle;
