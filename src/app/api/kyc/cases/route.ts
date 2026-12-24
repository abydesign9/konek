import { getSessionUserId } from "@/lib/auth/session";
import { advanceCase,customerCases,openCase,CaseConflict } from "@/lib/kyc/cases";
import { newOrdersAllowed,unavailable } from "@/lib/security/programmes";

export async function GET() {
  if (!newOrdersAllowed()) return unavailable();
  const id=await getSessionUserId();
  if (!id) return Response.json({}, {status:401});
  return Response.json(await customerCases(id),{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(req:Request) {
  if (!newOrdersAllowed()) return unavailable();
  const id=await getSessionUserId();
  if (!id) return Response.json({}, {status:401});
  const b=await req.json().catch(()=>null);
  try {
    if (b?.action==="appeal") await openCase(id,"appeal");
    else if (b?.action==="answer") await advanceCase(id,b.id,b.version,"answer",b.choice);
    else throw new CaseConflict();
    return Response.json({ok:true});
  } catch (error) {
    if (error instanceof CaseConflict) return Response.json({error:"Refresh your review status."},{status:409});
    throw error;
  }
}
