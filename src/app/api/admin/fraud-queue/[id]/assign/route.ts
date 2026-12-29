import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";
import { query } from "@/lib/db";
import { logAudit } from "@/lib/audit";

export async function POST(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    await assertPermission(admin.role, "fraud.review");
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }

  const result=await query(
    `UPDATE fraud_queue SET assigned_admin_id = $2, status = 'in_review', resolved_at=NULL WHERE id = $1 AND status IN ('open','escalated')`,
    [params.id, admin.adminUserId]
  );
  if (!result.rowCount) return NextResponse.json({error:"This flag changed or belongs to another reviewer. Refresh the queue."},{status:409});
  await logAudit(admin.adminUserId, "fraud_queue_assigned", "fraud_queue", params.id);
  return NextResponse.json({ ok: true });
}
