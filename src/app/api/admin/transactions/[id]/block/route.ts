import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";
import { query } from "@/lib/db";
import { logAudit } from "@/lib/audit";

// Record a risk flag without asserting a provider outcome.
export async function POST(req: NextRequest, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await assertPermission(admin.role, "fraud.review");
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }

  const b = await req.json().catch(() => ({}));
  const reason = typeof b?.reason === "string" && b.reason.trim() ? b.reason.trim() : "Blocked by admin (suspected fraud)";

  const { rows } = await query<{ user_id: string; status: string }>(
    `SELECT user_id, status FROM transactions WHERE id = $1`,
    [params.id]
  );
  const txn = rows[0];
  if (!txn) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });

  const { rows: flag } = await query<{ id: string }>(
    `INSERT INTO risk_flags (user_id, flag, detail) VALUES ($1, 'transaction_blocked', $2) RETURNING id`,
    [txn.user_id, JSON.stringify({ transactionId: params.id, reason })]
  );
  await query(`INSERT INTO fraud_queue (risk_flag_id, priority) VALUES ($1, 'high')`, [flag[0].id]);

  // A risk flag cannot establish that a supplier or bank rejected a dispatch.
  const stopped = Boolean((await query(`UPDATE transactions t SET status='failed',failure_reason='risk_block',updated_at=now()
    WHERE t.id=$1 AND t.status='initiated' AND t.vendor IS NULL AND t.vendor_ref IS NULL
      AND t.journal_id IS NULL AND t.type <> 'fund_wallet'
      AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.txn_id=t.id) RETURNING id`,[params.id])).rowCount);
  await logAudit(admin.adminUserId, "transaction_blocked", "transaction", params.id, {
    reason,
    stopped,
    previousStatus: txn.status,
  });

  return NextResponse.json({
    ok: true,
    stopped,
    message: stopped ? "Blocked before dispatch." : "Flagged for review. Existing payments and holds remain subject to reconciliation.",
  });
}
