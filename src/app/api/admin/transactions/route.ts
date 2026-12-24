import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { query } from "@/lib/db";

export async function GET(req: NextRequest) {
  const admin=await getAdminSession();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if(!await roleHasPermission(admin.role,"reconciliation.view"))return NextResponse.json({error:"Access denied"},{status:403});
  await logAudit(admin.adminUserId,"sensitive_view","transactions","list",{reason:"Staff review"});

  const search = req.nextUrl.searchParams.get("q")?.trim();

  const params: unknown[] = [];
  let sql = `
    SELECT t.id, t.type, t.status, t.currency, t.amount_minor, t.vendor, t.vendor_ref,
           CASE WHEN t.failure_reason IS NULL THEN NULL ELSE 'Review required' END AS failure_reason, NULL AS recipient, t.created_at, concat('••••',right(u.phone,4)) AS phone
    FROM transactions t
    JOIN users u ON u.id = t.user_id
  `;
  if (search) {
    params.push(`%${search}%`);
    sql += ` WHERE u.phone ILIKE $1 OR t.id::text ILIKE $1 OR t.vendor_ref ILIKE $1 OR t.recipient->>'phone' ILIKE $1`;
  }
  sql += ` ORDER BY t.created_at DESC LIMIT 50`;

  const { rows } = await query(sql, params);
  return NextResponse.json({ transactions: rows });
}
