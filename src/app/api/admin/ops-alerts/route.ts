import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { query } from "@/lib/db";

// Real-time feed for the admin topnav bell — no polling of stale counts,
// each item is a live row from the table an admin would actually act on.
// Four sources today: open support tickets, unhealthy vendors, pending KYB
// applications, and open fraud-queue items. ("High value user" from the
// design spec has no backing concept in the schema yet, so it's left out
// rather than faked.)
interface OpsAlertItem {
  id: string;
  type: "ticket" | "provider" | "kyb" | "fraud";
  label: string;
  detail: string;
  href: string;
  created_at: string;
}

export async function GET() {
  const session=await getAdminSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const grants=await query<{permission_key:string}>("SELECT permission_key FROM admin_role_permissions WHERE role_name=$1",[session.role]);
  const can=(grant:string)=>grants.rows.some(r=>r.permission_key===grant);
  const [tickets, vendors, kyb, fraud] = await Promise.all([
    can("support.reply") ? query<{ total:string; id: string; subject: string; priority: string; created_at: string }>(
      `SELECT count(*) OVER() AS total, id, subject, priority, created_at FROM support_messages WHERE status = 'open' ORDER BY created_at DESC LIMIT 8`
    ) : {rows:[]},
    can("vendors.manage") ? query<{ total:string; id: string; last_health_check: string | null }>(
      `SELECT count(*) OVER() AS total, id, last_health_check FROM vendors WHERE healthy = false ORDER BY last_health_check DESC NULLS LAST LIMIT 8`
    ) : {rows:[]},
    can("business.approve") ? query<{ total:string; id: string; legal_name: string; created_at: string }>(
      `SELECT count(*) OVER() AS total, id, legal_name, created_at FROM business_accounts WHERE kyb_status = 'pending' AND NOT management_only ORDER BY created_at DESC LIMIT 8`
    ) : {rows:[]},
    can("fraud.review") ? query<{ total:string; id: string; priority: string; flag: string; created_at: string }>(
      `SELECT count(*) OVER() AS total, fq.id, fq.priority, rf.flag, fq.created_at
       FROM fraud_queue fq JOIN risk_flags rf ON rf.id = fq.risk_flag_id
       WHERE fq.status = 'open' ORDER BY fq.created_at DESC LIMIT 8`
    ) : {rows:[]},
  ]);

  const items: OpsAlertItem[] = [
    ...tickets.rows.map((t) => ({
      id: t.id,
      type: "ticket" as const,
      label: "New ticket",
      detail: `${t.subject} · ${t.priority}`,
      href: "/admin/support",
      created_at: t.created_at,
    })),
    ...vendors.rows.map((v) => ({
      id: v.id,
      type: "provider" as const,
      label: "Provider down",
      detail: v.id,
      href: "/admin#providers",
      created_at: v.last_health_check ?? new Date(0).toISOString(),
    })),
    ...kyb.rows.map((b) => ({
      id: b.id,
      type: "kyb" as const,
      label: "Business signup",
      detail: b.legal_name,
      href: "/admin#business-review",
      created_at: b.created_at,
    })),
    ...fraud.rows.map((f) => ({
      id: f.id,
      type: "fraud" as const,
      label: "Fraud queue",
      detail: `${f.flag} · ${f.priority}`,
      href: "/admin#risk",
      created_at: f.created_at,
    })),
  ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return NextResponse.json({
    total: [tickets,vendors,kyb,fraud].reduce((sum,q)=>sum+Number(q.rows[0]?.total??0),0),
    items: items.slice(0, 8),
  },{headers:{"Cache-Control":"private, no-store"}});
}
