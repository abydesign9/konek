import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";
import { reviewRefund, TransactionNotRefundableError } from "@/lib/ledger/refund";

export async function POST(_req: Request, { params: paramsPromise }: { params: Promise<{ txnId: string }> }) {
  const params = await paramsPromise;
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    // Refunds move money out — gate on the finance capability, not just a session.
    await assertPermission(admin.role, "refunds.issue");
    const body = await _req.json().catch(() => ({}));
    if (!["inspect","request","approve"].includes(body?.action)) return NextResponse.json({error:"Choose a refund action."},{status:400});
    const result = await reviewRefund(params.txnId, admin.adminUserId, body);
    return NextResponse.json(result, { status: body.action==="request" ? 202 : 200 });
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    if (err instanceof TransactionNotRefundableError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }
}
