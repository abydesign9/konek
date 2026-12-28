import {roleHasPermission} from "@/lib/admin/permissions";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import { query } from "@/lib/db";

// Agent roster for the admin console: identity, tier/rate, status, float and the
// performance numbers ops needs to approve, tier up, or chase an agent.
// Pending applications sort first so approvals never get buried.
export async function GET() {
  const session=await getAdminSession();
  if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
  if(!await roleHasPermission(session.role,"agents.manage")){
    return NextResponse.json({error:"Access denied."},{status:403});
  }

  const { rows } = await query(
    `SELECT a.id,
            CASE WHEN proof.agent IS NULL THEN 'none' WHEN v.id IS NULL THEN 'requested' ELSE 'attached' END AS address_state,
            a.tier,
            a.commission_rate,rate.ngn_minor,coalesce(rate.revision,0) AS rate_revision,
            a.status,
            a.created_at,
            a.approved_at,
            u.phone,
            u.email,
            u.full_name,
            COALESCE(ab.balance_minor, 0) AS float_minor,
            COALESCE(c.unpaid_minor, 0)   AS unpaid_minor,
            COALESCE(c.paid_minor, 0)     AS paid_minor,
            COALESCE(c.sales, 0)          AS sales,
            COALESCE(c.mtd_minor, 0)      AS mtd_minor
       FROM agents a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN LATERAL (SELECT revision,ngn_minor FROM agent_order_rates WHERE agent=a.id ORDER BY revision DESC LIMIT 1) rate ON true
       LEFT JOIN agent_address_requests proof ON proof.agent=a.id
       LEFT JOIN user_verifications v ON v.id=proof.verification AND v.user_id=u.id AND v.method='proof_of_address'
        AND v.status='verified' AND v.verified_at=proof.verified_at AND v.identity_generation=u.identity_generation
        AND (v.expires_at IS NULL OR v.expires_at>now())
       LEFT JOIN account_balances ab ON ab.account_id = a.float_account_id
       LEFT JOIN LATERAL (
         SELECT COALESCE(SUM(amount_minor) FILTER (WHERE NOT paid), 0) AS unpaid_minor,
                COALESCE(SUM(amount_minor) FILTER (WHERE paid), 0)     AS paid_minor,
                COUNT(*)                                              AS sales,
                COALESCE(SUM(amount_minor) FILTER (WHERE created_at >= date_trunc('month', now())), 0) AS mtd_minor
           FROM agent_commissions WHERE agent_id = a.id AND currency='NGN'
       ) c ON true
      ORDER BY (a.status = 'pending') DESC, a.created_at DESC`
  );

  return NextResponse.json({ agents: rows },{headers:{"Cache-Control":"private, no-store"}});
}
