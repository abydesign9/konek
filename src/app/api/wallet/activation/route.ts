import {getSessionUserId,businessRequest} from "@/lib/auth/session";
import {verifyPin,IncorrectPinError,PinLockedError,PinNotSetError} from "@/lib/auth/pin";
import {boundedText,BodyLimit} from "@/lib/budget";
import {query} from "@/lib/db";
import {consumerCheckoutAllowed} from "@/lib/security/programmes";
import {activateMockAccount} from "@/lib/demo/service";
import {RouteUnavailable} from "@/lib/demo/partners.server";
import {isWallet,walletCodes} from "@/lib/demo/exchange";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";

function reply(body:object,status=200){
 return Response.json({mode:"mock",...body},{status,headers:{"Cache-Control":"private, no-store"}});
}
async function handle(req:Request){
 if(!consumerCheckoutAllowed()||await businessRequest())return reply({error:"Unavailable."},404);
 const owner=await getSessionUserId();
 if(!owner)return reply({error:"Sign in to continue."},401);
 if(req.method==="GET"){
   const {rows:[row]}=await query("SELECT snapshot->'accountActivations' AS records FROM raviion_demo.sessions WHERE owner_id=$1 AND area='personal'",[owner]);
   return reply({feeMinor:0,requires:["consent","pin"],accounts:walletCodes.map(currency=>{
     const record=row?.records?.[currency];
     return {currency,status:record?.status??"inactive",consentAt:record?.consentAt};
   })});
 }
 try{
   const data=JSON.parse(await boundedText(req,512));
   if(!isWallet(data?.currency)||data.consent!==true||typeof data.pin!=="string"||!/^\d{4}$/.test(data.pin))
     return reply({error:"Choose a currency, confirm consent and enter your PIN."},400);
   await checkRateLimit("activation:"+owner,12,60000);
   await verifyPin(owner,data.pin);
   return reply(await activateMockAccount(owner,data.currency));
 }catch(e){
   if(e instanceof BodyLimit||e instanceof SyntaxError)return reply({error:"Invalid request."},400);
   if(e instanceof IncorrectPinError||e instanceof PinLockedError||e instanceof PinNotSetError)return reply({error:e.message},403);
   if(e instanceof RateLimitExceededError)return reply({error:"Try again later."},429);
   if(e instanceof RouteUnavailable)return reply({error:e.message},503);
   throw e;
 }
}
export const GET=handle;
export const POST=handle;
