import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { getSessionUserId } from "@/lib/auth/session";
import { startRenewal } from "@/lib/kyc/renewal";

export async function POST(request: Request) {
  if (!newOrdersAllowed()) return unavailable();
  const id = await getSessionUserId();
  if (!id) return Response.json({error:"Sign in again."},{status:401});
  const body = await request.json().catch(()=>null);
  if (body?.consent !== true || !await startRenewal(id,body.version)) {
    return Response.json({error:"Refresh your status and check the renewal conditions."},{status:409});
  }
  return Response.json({started:true},{headers:{"Cache-Control":"no-store"}});
}
