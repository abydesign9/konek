import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";
import { approveAgent } from "@/lib/agents/agentService";

export async function POST(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await assertPermission(admin.role, "agents.manage");
    await approveAgent(params.id, admin.email);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if((err as {code?:string}).code==="P1017")return NextResponse.json({error:"Attach the requested address verification first."},{status:409});
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }
}
