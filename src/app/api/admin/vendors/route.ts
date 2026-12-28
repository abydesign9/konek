import {roleHasPermission} from "@/lib/admin/permissions";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { query } from "@/lib/db";

export async function GET() {
  const session=await getAdminSession();
  if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
  if(!await roleHasPermission(session.role,"vendors.manage")){
    return NextResponse.json({error:"Access denied."},{status:403});
  }

  const { rows } = await query(
    `SELECT id, kind, priority, healthy, last_health_check FROM vendors ORDER BY kind, priority`
  );
  return NextResponse.json({ vendors: rows });
}
