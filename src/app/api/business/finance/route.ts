import {finance} from "@/lib/books/finance";
import {data} from "@/lib/books/inputs";
import {BookError} from "@/lib/books/math";
import {getSessionUserId} from "@/lib/auth/session";
import {boundedText,consume,refusal,Throttled,Capacity} from "@/lib/budget";
async function handle(req:Request){
 const actor=await getSessionUserId(),company=req.headers.get("x-konek-workspace");
 if(!actor||!company||process.env.BUSINESS_BOOKS!=="true")return Response.json({error:"Choose a business account."},{status:403});
 try{
  await consume(["business-finance",actor,60,60000]);
  const b=req.method==="POST"?data(JSON.parse(await boundedText(req,2048))):undefined;
  return Response.json(await finance({actor,company},b),{headers:{"Cache-Control":"private, no-store"}});
 }catch(e){
  if(e instanceof Capacity||e instanceof Throttled)return refusal(e);
  if(e instanceof BookError)return Response.json({error:e.message},{status:e.status});
  return Response.json({error:"Refresh and check the register before retrying."},{status:503});
 }
}
export const GET=handle,POST=handle;
