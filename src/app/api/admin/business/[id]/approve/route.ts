import {AuthorityPending} from "@/lib/business/businessService";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";
import { approveBusiness } from "@/lib/business/businessService";

export async function POST(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await assertPermission(admin.role, "business.approve");
    if (!await approveBusiness(params.id, admin.email)) return NextResponse.json({error:"Business not found"},{status:404});
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthorityPending) return NextResponse.json({error:"Verified authority evidence is required."},{status:409});
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }
}
