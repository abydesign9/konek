import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { query } from "@/lib/db";

export async function GET() {
  const admin=await getAdminSession();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if(!await roleHasPermission(admin.role,"fraud.review"))return NextResponse.json({error:"Access denied"},{status:403});
  await logAudit(admin.adminUserId,"sensitive_view","fraud-queue","list",{reason:"Staff review"});

  const { rows } = await query(
    `SELECT fq.id, fq.priority, fq.status, fq.notes, fq.created_at, fq.assigned_admin_id,
            rf.flag, NULL AS detail, concat('••••',right(u.phone,4)) AS phone
     FROM fraud_queue fq
     JOIN risk_flags rf ON rf.id = fq.risk_flag_id
     JOIN users u ON u.id = rf.user_id
     ORDER BY
       CASE fq.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
       fq.created_at DESC
     LIMIT 50`
  );
  return NextResponse.json({ items: rows });
}
