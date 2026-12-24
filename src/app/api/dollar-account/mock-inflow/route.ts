import {mockDisabledResponse} from "@/lib/security/mockGuard";
import {POST as money} from "@/app/api/money/route";
export async function POST(req:Request){
  const blocked=mockDisabledResponse();
  if(blocked) return blocked;
  const body=await req.clone().json().catch(()=>null);
  if(body?.action!=="deposit") return Response.json({error:"Use the test deposit form at /wallet/money"},{status:409});
  return money(req);
}
