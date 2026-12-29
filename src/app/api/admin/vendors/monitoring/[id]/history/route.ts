import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { getVendorHealthHistory } from "@/lib/vendors/vendorMonitoring";

export async function GET(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  if (!(await getAdminSession())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ history: await getVendorHealthHistory(params.id) });
}
