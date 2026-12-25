// All new conversions require a server quote, current terms and a fresh PIN.
import {POST as money} from "@/app/api/money/route";
import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";
export async function POST(req:Request){
  if(!newOrdersAllowed()) return unavailable();
  const body=await req.clone().json().catch(()=>null);
  if(body?.action!=="accept") return Response.json({error:"Review a new quote at /wallet/money"},{status:409});
  return money(req);
}
