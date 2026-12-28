import { NextResponse } from "next/server";
import { roleHasPermission } from "@/lib/admin/permissions";
import { logAudit } from "@/lib/audit";
import { getAdminSession } from "@/lib/admin/session";
import { query } from "@/lib/db";

export async function GET() {
  const admin=await getAdminSession();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  if (!await roleHasPermission(admin.role,"business.approve")) return NextResponse.json({error:"Forbidden"},{status:403});
  const { rows } = await query(
    `SELECT b.id, b.management_only, b.legal_name, CASE WHEN b.reg_number IS NOT NULL THEN '••••'||right(b.reg_number,3) END AS reg_number, b.business_type, b.kyb_status, CASE WHEN u.phone IS NOT NULL THEN '••••'||right(u.phone,4) END AS phone, b.created_at,
       a.business_id IS NOT NULL AND NOT coalesce(a.authority_verified_at<=now() AND a.authority_expires_at>now() AND a.applicant_id=b.owner_user_id,false) AS needs_authority
     FROM business_accounts b JOIN users u ON u.id = b.owner_user_id
     LEFT JOIN business_applications a ON a.business_id=b.id
     ORDER BY b.created_at DESC`
  );
  await logAudit(admin.adminUserId,"business_list_view","business_account",undefined,{count:rows.length});
  return NextResponse.json({ businesses: rows },{headers:{"Cache-Control":"private, no-store"}});
}
