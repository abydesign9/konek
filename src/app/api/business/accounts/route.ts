import {query} from "@/lib/db";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { requireVerifiedBusiness } from "@/lib/business/requestTeam";
import { getBusinessBalances, getBusinessOwner } from "@/lib/business/businessWallet";

// The business's own wallet balances (separate ledger from the owner's personal
// wallet). Any team member can view; only the owner can fund (see /fund).
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const gate=await requireVerifiedBusiness(userId);
  if (!gate.ok) return NextResponse.json({ balances: [], isOwner: false });

  const membership=gate.membership;
  const [balances, ownerId] = await Promise.all([
    getBusinessBalances(membership.businessAccountId),
    getBusinessOwner(membership.businessAccountId),
  ]);

  const activity=ownerId===userId?(await query(
    `SELECT e.id,e.created_at,e.amount_minor,e.currency FROM ledger_entries e
     JOIN ledger_accounts a ON a.id=e.account_id
     WHERE a.owner_type='business' AND a.owner_id=$1 AND a.kind='wallet'
     ORDER BY e.created_at DESC,e.id DESC LIMIT 50`,[membership.businessAccountId])).rows:[];
  return NextResponse.json({ balances, activity, isOwner: ownerId === userId });
}
