import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { query } from "@/lib/db";

export async function GET(req:Request) {
  const admin=await getAdminSession();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if(!await roleHasPermission(admin.role,"fraud.review"))return NextResponse.json({error:"Access denied"},{status:403});
  await logAudit(admin.adminUserId,"sensitive_view","fraud-queue","list",{reason:"Staff review"});

  const view=new URL(req.url).searchParams.get("view");
  const states=view==="resolved"?["resolved"]:view==="mine"?["in_review"]:view==="escalated"?["escalated"]:["open","in_review","escalated"];
  const { rows } = await query(
    `SELECT fq.id, fq.priority, fq.status, fq.notes, fq.created_at, fq.assigned_admin_id,
            rf.flag, NULL AS detail, '••••'||right(u.phone,4) AS phone
     FROM fraud_queue fq
     JOIN risk_flags rf ON rf.id = fq.risk_flag_id
     JOIN users u ON u.id = rf.user_id
     WHERE fq.status = ANY($1::text[]) AND ($2::uuid IS NULL OR fq.assigned_admin_id=$2)
     ORDER BY
       CASE WHEN fq.status='resolved' THEN fq.resolved_at END DESC, CASE fq.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
       fq.created_at DESC
     LIMIT 50`,[states,view==="mine"?admin.adminUserId:null]
  );
  return NextResponse.json({ items: rows },{headers:{"Cache-Control":"private, no-store"}});
}
