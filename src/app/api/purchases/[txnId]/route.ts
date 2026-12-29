import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";

export async function GET(_req: NextRequest, { params: paramsPromise }: { params: Promise<{ txnId: string }> }) {
  const params = await paramsPromise;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(params.txnId))
    return NextResponse.json({error:"Not found"},{status:404});
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const { rows } = await query<{
    id: string;
    type: string;
    status: string;
    has_delivery: boolean;
    vendor_ref: string | null;
    failure_reason: string | null;
  }>(
    `SELECT id, type, status, token IS NOT NULL AND (type<>'electricity' OR recipient->>'meterType' IS DISTINCT FROM 'postpaid') AS has_delivery, vendor_ref, failure_reason
       FROM transactions
      WHERE id = $1 AND user_id = $2 AND type IN ('airtime','data','electricity','cable','esim') AND recipient->>'businessAccountId' IS NULL`,
    [params.txnId, userId]
  );

  if (!rows[0]) return NextResponse.json({ error: "Purchase not found" }, { status: 404 });
  const txn = rows[0];
  return NextResponse.json({
    txnId: txn.id,
    serviceType: txn.type,
    status: txn.status,
    deliveryAvailable: txn.status === "delivered" && txn.has_delivery,
    vendorRef: txn.vendor_ref,
    failureReason: txn.status === "failed" ? txn.failure_reason : null,
  },{headers:{"Cache-Control":"private, no-store"}});
}
