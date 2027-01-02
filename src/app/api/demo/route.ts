import {personal} from "@/lib/profile/personal";
import {consumerCheckoutAllowed} from "@/lib/security/programmes";
import {sampleAccount} from "@/lib/demo/receiving";
import {hasPinSet,verifyPin,PinNotSetError,IncorrectPinError,PinLockedError,InvalidPinFormatError} from "@/lib/auth/pin";
import {currentRates} from "@/lib/demo/service";
import {boundedText,BodyLimit} from "@/lib/budget";
import {getSessionUserId} from "@/lib/auth/session";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {desk,DemoError,perform} from "@/lib/demo/service";

function reply(body:unknown,status=200){
  return Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}
async function handle(req:Request){
  const business=new URL(req.url).pathname==="/api/business/payment-tests";
  if(!business && !consumerCheckoutAllowed())return reply({error:"Test payments unavailable."},404);
  if(business && process.env.VERCEL_ENV && (process.env.NEXT_PUBLIC_TEST_CHECKOUT!=="true" ||
     process.env.KONEK_PROVIDER_DISABLED!=="true" || process.env.KONEK_PROGRAMME_REVOKED!=="true" ||
     process.env.ENABLE_MOCKS!=="false"))return reply({error:"Test payments unavailable."},404);
  const owner=await getSessionUserId();
  if(!owner)return reply({error:"Sign in to continue."},401);
  const area=new URL(req.url).searchParams.get("area");
  if((area==="business")!==business)return reply({error:"Choose the correct portal."},403);
  try{
    if(req.method==="GET")return reply({preferred:area==="personal"?(await personal(owner)).currency?.value:undefined,account:area==="personal"?sampleAccount(owner):undefined,...await desk(owner,area),rates:await currentRates(),hasPin:await hasPinSet(owner)});
    await checkRateLimit("demo:"+owner,40,60000);
    const data=JSON.parse(await boundedText(req,2048));
    if(area==="personal"&&["esim","fees","tuition","international","roaming","data","airtime","router"].includes(data?.action)&&!data.planId)return reply({error:"Select a current plan or provider."},400);
    if(typeof data?.pin!=="string")return reply({error:"Enter your transaction PIN."},400);
    await verifyPin(owner,data.pin);
    delete data.pin;
    if(["convert","sell","abroad"].includes(data.action)&&(!data.quoted||(!data.currency&&!data.source)))return reply({error:"Review the exchange rate."},400);
    const receipt=await perform(owner,area,req.headers.get("Idempotency-Key")??"",data);
    return reply({receipt,...await desk(owner,area)});
  }catch(e){
    if(e instanceof SyntaxError||e instanceof BodyLimit)return reply({error:"Invalid request."},400);
    if(e instanceof IncorrectPinError||e instanceof PinLockedError||e instanceof PinNotSetError||e instanceof InvalidPinFormatError)return reply({error:e.message},403);
    if(e instanceof DemoError)return reply({error:e.message},409);
    if(e instanceof RateLimitExceededError)return reply({error:"Wait a minute and try again."},429);
    throw e;
  }
}
export const GET=handle;
export const POST=handle;
