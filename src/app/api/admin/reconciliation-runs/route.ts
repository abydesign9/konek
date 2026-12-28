import {roleHasPermission} from "@/lib/admin/permissions";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { query } from "@/lib/db";

export async function GET() {
  const session=await getAdminSession();
  if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
  if(!await roleHasPermission(session.role,"reconciliation.view")){
    return NextResponse.json({error:"Access denied."},{status:403});
  }

  const { rows } = await query(
    `SELECT vendor, period_start, ledger_total_minor, vendor_total_minor, drift_minor, status, run_at
     FROM reconciliation_runs ORDER BY run_at DESC LIMIT 30`
  );
  return NextResponse.json({ runs: rows });
}
