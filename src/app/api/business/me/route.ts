import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { canDistribute, getMembership } from "@/lib/business/requestTeam";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  // Membership-aware: team members see the business too, with their role.
  const membership = await getMembership(userId);
  if (!membership) return NextResponse.json({ business: null, role: null, canDistribute: false });

  const { rows } = await query(
    `SELECT id, legal_name, management_only, brand_name, business_type, kyb_status, created_at,
            notify_failed_distributions, notify_low_balance, low_balance_threshold_minor, brand_emoji
     FROM business_accounts WHERE id = $1`,
    [membership.businessAccountId]
  );
  const reviews=await query("SELECT product,status FROM business_product_reviews WHERE business_id=$1 ORDER BY product",[membership.businessAccountId]);
  return NextResponse.json({
    reviews:reviews.rows,
    business: rows[0] ?? null,
    role: membership.role,
    canDistribute: !rows[0]?.management_only && canDistribute(membership.role),
  });
}
