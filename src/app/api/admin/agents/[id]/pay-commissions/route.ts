import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";
import { payAgentCommissions,previewCommissions,CommissionReviewChanged } from "@/lib/agents/agentService";

export async function GET(_req:Request,{params: paramsPromise}:{params: Promise<{id:string}>}){
  const params = await paramsPromise;
  const staff=await getAdminSession();
  if(!staff)return NextResponse.json({error:"Sign in required."},{status:401});
  try{
    await assertPermission(staff.role,"agents.manage");
    if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(params.id))return NextResponse.json({error:"Invalid agent."},{status:400});
    return NextResponse.json(await previewCommissions(params.id),{headers:{"Cache-Control":"private, no-store"}});
  }catch(error){
    if(error instanceof ForbiddenError)return NextResponse.json({error:error.message},{status:403});
    if(error instanceof CommissionReviewChanged)return NextResponse.json({error:"Review the source amounts first."},{status:409});
    throw error;
  }
}

export async function POST(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  if (!newOrdersAllowed()) return unavailable();
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    // Commission payout moves money out — gate on the finance capability.
    await assertPermission(admin.role, "agents.manage");
    const body=await req.json().catch(()=>null);
    if(typeof body?.review!=="string"||!/^[a-f0-9]{64}$/.test(body.review))return NextResponse.json({error:"Preview commissions before release."},{status:409});
    const result = await payAgentCommissions(params.id, admin.email,body.review);
    return NextResponse.json(result);
  } catch (err) {
    if(err instanceof CommissionReviewChanged)return NextResponse.json({error:"Commissions changed. Refresh and review again."},{status:409});
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }
}
