import { getAdminSession } from "@/lib/admin/session";
import { ForbiddenError } from "@/lib/admin/permissions";
import { pauseMarketplace,ServiceClosed } from "@/lib/security/capabilities";

export async function POST(request:Request) {
  const admin=await getAdminSession();
  if (!admin) return Response.json({error:"Unauthorized"},{status:401});
  const body=await request.json().catch(()=>null);
  try {
    return Response.json(await pauseMarketplace(admin.adminUserId,body?.version,body?.mode,body?.service));
  } catch (e) {
    if (e instanceof ForbiddenError) return Response.json({error:"Forbidden"},{status:403});
    if (e instanceof ServiceClosed) return Response.json({error:"Refresh to see the current release state."},{status:409});
    throw e;
  }
}
