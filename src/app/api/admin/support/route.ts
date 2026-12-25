import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { listMessagesForAdmin } from "@/lib/support/supportService";

export async function GET(req: NextRequest) {
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if(!await roleHasPermission(admin.role,"support.reply"))return NextResponse.json({error:"Access denied"},{status:403});
  await logAudit(admin.adminUserId,"sensitive_view","support","list",{reason:"Staff review"});

  const messages = await listMessagesForAdmin({
    status: req.nextUrl.searchParams.get("status") ?? undefined,
    category: req.nextUrl.searchParams.get("category") ?? undefined,
    priority: req.nextUrl.searchParams.get("priority") ?? undefined,
  });
  return NextResponse.json({ messages });
}
