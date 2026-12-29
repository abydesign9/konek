import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { deactivateAdminUser } from "@/lib/admin/adminUsers";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";

export async function POST(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    await assertPermission(admin.role, "admin_users.manage");
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }

  const input=await req.json().catch(()=>null);
  if(typeof input?.reason!=="string"||!await deactivateAdminUser(params.id,admin.adminUserId,input.reason))
    return NextResponse.json({error:"Check the reason, account and current permissions."},{status:409});
  return NextResponse.json({ ok: true });
}
