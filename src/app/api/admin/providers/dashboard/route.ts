import {roleHasPermission} from "@/lib/admin/permissions";
import {logAudit} from "@/lib/audit";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { getProviderDashboard } from "@/lib/vendors/providerDashboard";

// Aggregated operations view: per-provider health/state, circuit, float, metrics
// (success/failure/timeout rate, p50/p95), routing decision, and last sync/webhook.
export async function GET() {
  const admin=await getAdminSession();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if(!await roleHasPermission(admin.role,"vendors.manage"))return NextResponse.json({error:"Access denied"},{status:403});
  await logAudit(admin.adminUserId,"sensitive_view","providers/dashboard","list",{reason:"Staff review"});
  return NextResponse.json({ providers: await getProviderDashboard() });
}
