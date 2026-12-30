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

  const raw=req.nextUrl.searchParams.get("page");
  const page=raw===null?undefined:Number(raw);
  if(page!==undefined&&(!Number.isSafeInteger(page)||page<1||page>100000))return NextResponse.json({error:"Invalid page"},{status:400});
  const portal=req.nextUrl.searchParams.get("portal")||undefined;
  if(portal!==undefined&&portal!=="business"&&portal!=="personal")return NextResponse.json({error:"Invalid portal"},{status:400});
  const messages = await listMessagesForAdmin({
    portal,
    page,
    status: req.nextUrl.searchParams.get("status") ?? undefined,
    category: req.nextUrl.searchParams.get("category") ?? undefined,
    priority: req.nextUrl.searchParams.get("priority") ?? undefined,
  });
  return NextResponse.json(page===undefined?{messages}:{messages:messages.slice(0,50),hasNext:messages.length>50,page});
}
