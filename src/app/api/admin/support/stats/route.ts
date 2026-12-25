import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { getSupportStats } from "@/lib/support/supportService";

export async function GET() {
  const admin=await getAdminSession();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if(!await roleHasPermission(admin.role,"support.reply"))return NextResponse.json({error:"Access denied"},{status:403});
  await logAudit(admin.adminUserId,"sensitive_view","support/stats","list",{reason:"Staff review"});
  return NextResponse.json(await getSupportStats());
}
