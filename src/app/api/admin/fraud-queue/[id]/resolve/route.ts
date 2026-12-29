import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { query } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";

const VALID_STATUSES = ["resolved", "escalated"];

export async function POST(req: NextRequest, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const { status, notes } = body ?? {};
  if (!VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: `status must be one of ${VALID_STATUSES.join(", ")}` }, { status: 400 });
  }

  try {
    await assertPermission(admin.role, "fraud.review");
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }

  const result=await query(
    `WITH changed AS (UPDATE fraud_queue SET status = $2, notes = COALESCE($3,notes), resolved_at = CASE WHEN $2='resolved' THEN now() END WHERE id = $1 AND assigned_admin_id=$4 AND status='in_review' RETURNING risk_flag_id)
     UPDATE risk_flags SET resolved=($2='resolved') WHERE id IN (SELECT risk_flag_id FROM changed)`,
    [params.id, status, notes ?? null, admin.adminUserId]
  );
  if (!result.rowCount) return NextResponse.json({error:"This flag changed or belongs to another reviewer. Refresh the queue."},{status:409});
  await logAudit(admin.adminUserId, "fraud_queue_resolved", "fraud_queue", params.id, { status, notes });
  return NextResponse.json({ ok: true });
}
