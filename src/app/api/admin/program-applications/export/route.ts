import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { listApplications, applicationsToCsv } from "@/lib/programs/applicationService";
import { isProgramKey } from "@/lib/programs/programForms";

// Admin-only: download all applications for one program as CSV.
export async function GET(req: NextRequest) {
  const session=await getAdminSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  if(!await roleHasPermission(session.role,"programs.review"))return NextResponse.json({error:"Access denied."},{status:403});
  const program = req.nextUrl.searchParams.get("program");
  if (!isProgramKey(program)) {
    return NextResponse.json({ error: "program must be ambassador, influencer or creator_club" }, { status: 400 });
  }

  const rows = await listApplications(program);
  await logAudit(session.adminUserId,"program_export","program_applications",program,{count:rows.length});
  const csv = applicationsToCsv(program, rows);
  return new NextResponse(csv, {
    headers: {
      "Cache-Control":"private, no-store",
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="raviion-${program}-applications.csv"`,
    },
  });
}
