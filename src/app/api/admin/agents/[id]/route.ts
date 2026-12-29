import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import {newOrdersAllowed,unavailable} from "@/lib/security/programmes";
import {withTransaction,query} from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { assertPermission, ForbiddenError } from "@/lib/admin/permissions";

const STATUSES = ["pending", "active", "suspended", "rejected", "closed"] as const;
const TIERS = ["bronze", "silver", "gold"] as const;

// Manage one agent: status (approve / suspend / reinstate), tier and commission
// rate. Rate is stored as a fraction (0.02 = 2%) and capped so a typo can't hand
// out a 500% commission on every downstream sale.
export async function PATCH(req: NextRequest, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const admin = (await getAdminSession());
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await assertPermission(admin.role, "agents.manage");
  } catch (err) {
    if (err instanceof ForbiddenError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }

  const b = await req.json().catch(() => null);
  if(b&&typeof b==="object"&&"perOrder" in b){
    if(!newOrdersAllowed())return unavailable();
    const n=b.perOrder;
    if(!Number.isSafeInteger(b.revision)||b.revision<0||
      (n!==null&&(!Number.isSafeInteger(n)||n<1||n>2147483647)))
      return NextResponse.json({error:"Enter a valid amount in kobo."},{status:400});
    return withTransaction(async db=>{
      const agent=await db.query("SELECT id FROM agents WHERE id=$1 AND status='active' FOR UPDATE",[params.id]);
      if(!agent.rowCount)return NextResponse.json({error:"Choose an active agent."},{status:409});
      const last=(await db.query("SELECT revision,ngn_minor FROM agent_order_rates WHERE agent=$1 ORDER BY revision DESC LIMIT 1",[params.id])).rows[0];
      if((last?.revision??0)!==b.revision||(last?.ngn_minor??null)===n)
        return NextResponse.json({error:"No change or stale rate. Refresh the roster."},{status:409});
      const revision=b.revision+1;
      await db.query("INSERT INTO agent_order_rates(agent,revision,ngn_minor,actor) VALUES($1,$2,$3,$4)",[params.id,revision,n,admin.adminUserId]);
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'agent_order_rate','agent',$2,$3)",
        [admin.adminUserId,params.id,{revision,previous:last?.ngn_minor??null,ngnMinor:n}]);
      return NextResponse.json({revision});
    });
  }
  const sets: string[] = [];
  const vals: unknown[] = [params.id];

  if ("status" in (b ?? {})) {
    if (!STATUSES.includes(b.status)) {
      return NextResponse.json({ error: `status must be one of ${STATUSES.join(", ")}` }, { status: 400 });
    }
    vals.push(b.status);
    sets.push(`status = $${vals.length}`);
    // Stamp the approval the first time they go active.
    if (b.status === "active") sets.push(`approved_at = COALESCE(approved_at, now())`);
  }

  if ("tier" in (b ?? {})) {
    if (!TIERS.includes(b.tier)) {
      return NextResponse.json({ error: `tier must be one of ${TIERS.join(", ")}` }, { status: 400 });
    }
    vals.push(b.tier);
    sets.push(`tier = $${vals.length}`);
  }

  if ("commissionRate" in (b ?? {})) {
    const rate = Number(b.commissionRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 0.25) {
      return NextResponse.json({ error: "commissionRate must be between 0 and 0.25 (25%)" }, { status: 400 });
    }
    vals.push(rate);
    sets.push(`commission_rate = $${vals.length}`);
  }

  if (sets.length === 0) return NextResponse.json({ error: "nothing to update" }, { status: 400 });

  try {
    const { rowCount } = await query(`UPDATE agents SET ${sets.join(", ")} WHERE id = $1`, vals);
    if (!rowCount) return NextResponse.json({ error: "agent not found" }, { status: 404 });
  } catch(err) {
    if((err as {code?:string}).code==="P1017")return NextResponse.json({error:"Attach the requested address verification first."},{status:409});
    throw err;
  }

  await logAudit(admin.adminUserId, "agent_updated", "agent", params.id, b);
  return NextResponse.json({ ok: true });
}
