import {getSessionUserId} from "@/lib/auth/session";
import {PinNotSetError,PinLockedError,IncorrectPinError,InvalidPinFormatError} from "@/lib/auth/pin";
import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";
import {checkRateLimit,RateLimitExceededError} from "@/lib/rateLimit";
import {execute,openRequest} from "@/lib/money/service";
import {dashboard,statement} from "@/lib/money/read";
import {advance,MoneyError} from "@/lib/money/transfers";

const headers={"Cache-Control":"private, no-store"};
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
export async function GET(req:Request){
  const owner=await getSessionUserId();
  if(!owner) return reply({error:"Sign in required"},401);
  if(new URL(req.url).searchParams.has("statement")) return new Response(await statement(owner),{headers:{...headers,"Content-Type":"text/csv","Content-Disposition":"attachment; filename=konek-money.csv"}});
  return reply(await dashboard(owner));
}
export async function POST(req:Request){
  if(!newOrdersAllowed()) return unavailable();
  const owner=await getSessionUserId();
  if(!owner) return reply({error:"Sign in required"},401);
  try{
    await checkRateLimit("money:"+owner,40,60000);
    const b=await req.json().catch(()=>null);
    if(!b||typeof b.action!=="string") return reply({error:"Invalid request"},400);
    if(b.action==="view") return reply(await openRequest(String(b.token)));
    if(b.action==="check"){await advance(String(b.id),owner);return reply({ok:true});}
    return reply(await execute(owner,b,req.headers.get("Idempotency-Key")??""),b.action==="accept"?202:200);
  }catch(e){
    if(e instanceof MoneyError) return reply({error:e.message},e.status);
    if(e instanceof PinLockedError) return reply({error:"PIN temporarily locked"},423);
    if(e instanceof PinNotSetError) return reply({error:"Set your payment PIN first"},428);
    if(e instanceof IncorrectPinError||e instanceof InvalidPinFormatError) return reply({error:"Check your PIN"},401);
    if(e instanceof RateLimitExceededError) return reply({error:"Please wait before trying again"},429);
    throw e;
  }
}
