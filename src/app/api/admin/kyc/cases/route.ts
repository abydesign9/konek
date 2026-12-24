import { getAdminSession } from "@/lib/admin/session";
import { roleHasPermission } from "@/lib/admin/permissions";
import { advanceCase,caseQueue,CaseConflict } from "@/lib/kyc/cases";
import { newOrdersAllowed,unavailable } from "@/lib/security/programmes";

async function staff() {
  const session=await getAdminSession();
  return session && await roleHasPermission(session.role,"kyc.review") ? session.adminUserId : null;
}
export async function GET() {
  if (!newOrdersAllowed()) return unavailable();
  const id=await staff();
  if (!id) return Response.json({}, {status:403});
  return Response.json(await caseQueue(id),{headers:{"Cache-Control":"private, no-store"}});
}
export async function POST(req:Request) {
  if (!newOrdersAllowed()) return unavailable();
  const id=await staff();
  if (!id) return Response.json({}, {status:403});
  const b=await req.json().catch(()=>null);
  if (!["ask","propose","recheck","uphold","escalate"].includes(b?.action)) return Response.json({}, {status:400});
  try {
    return Response.json({state:await advanceCase(id,b.id,b.version,b.action,b.choice)});
  } catch (error) {
    if (error instanceof CaseConflict) return Response.json({error:"Review unavailable."},{status:409});
    throw error;
  }
}
