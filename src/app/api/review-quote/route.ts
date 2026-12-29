import {boundedText,consume,network,refusal,Capacity,Throttled} from "@/lib/budget";
import {respond} from "@/lib/books/quote";
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:Request){
 const closed=()=>reply({error:"Link unavailable."},404);
 if(process.env.BUSINESS_BOOKS!=="true")return closed();
 try{
   await consume(["public-document",network(req),30,60000]);
   const body=JSON.parse(await boundedText(req,512));
   if(typeof body?.token!=="string"||!/^[0-9a-f]{64}(\.[0-9a-f]{64})?$/.test(body.token))return closed();
   await consume(["document-link",body.token.split(".")[0],60,60000]);
   return reply(await respond(body.token,body.action));
 }catch(e){
   if(e instanceof Throttled||e instanceof Capacity)return refusal(e);
   return closed();
 }
}
