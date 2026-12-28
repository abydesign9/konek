import { createHash } from "node:crypto";
import { requireProgramme } from "@/lib/security/programmes";
import { query, withTransaction } from "@/lib/db";
import { postJournal } from "@/lib/ledger/postJournal";
import { getOrCreateAccount } from "@/lib/ledger/accounts";
import { logAudit } from "@/lib/audit";

export class AlreadyAnAgentError extends Error {
  constructor() {
    super("This account already has an agent application");
    this.name = "AlreadyAnAgentError";
  }
}

export async function applyAsAgent(userId: string): Promise<{ agentId: string }> {
  const { rows: existing } = await query<{ id: string }>(`SELECT id FROM agents WHERE user_id = $1`, [userId]);
  if (existing[0]) throw new AlreadyAnAgentError();

  const floatAccountId = await getOrCreateAccount("user", userId, "NGN", "agent_float");

  // Explicitly pending: the table default is 'active', which would make every
  // applicant an instantly commission-earning agent with no admin approval.
  const { rows } = await query<{ id: string }>(
    `INSERT INTO agents (user_id, float_account_id, status) VALUES ($1, $2, 'pending') RETURNING id`,
    [userId, floatAccountId]
  );
  await logAudit(userId, "agent_apply", "agent", rows[0].id);
  return { agentId: rows[0].id };
}

export async function approveAgent(agentId: string, adminActor: string): Promise<void> {
  await query(`UPDATE agents SET status = 'active', approved_at = now() WHERE id = $1`, [agentId]);
  await logAudit(adminActor, "agent_approved", "agent", agentId);
}

// Called after a delivered purchase — if the buyer is an active agent, they
// earn a volume rebate on that sale, tracked (not yet paid) until an admin
// runs payCommissions.
export async function recordCommissionIfAgent(
  userId: string,
  txnId: string,
  amountMinor: number,
  currency: string
): Promise<void> {
  // Freeze the rate at order creation. A late delivery must not pick up a
  // newer flat rate. Only a confirmed sale can accrue, at most once.
  await query(`WITH sale AS (
    SELECT a.id,t.id AS txn,t.currency,r.revision,
      coalesce(r.ngn_minor,round(t.amount_minor*a.commission_rate)) AS earned
    FROM agents a JOIN transactions t ON t.user_id=a.user_id
    LEFT JOIN LATERAL (
      SELECT revision,ngn_minor FROM agent_order_rates
      WHERE agent=a.id AND effective_at<=t.created_at AND t.currency='NGN'
      ORDER BY revision DESC LIMIT 1
    ) r ON true
    WHERE a.user_id=$1 AND a.status='active' AND t.id=$2 AND t.amount_minor=$3
      AND t.currency=$4 AND t.status='delivered' FOR SHARE OF a,t
  ) INSERT INTO agent_commissions(agent_id,source_txn_id,amount_minor,currency,rate_revision)
    SELECT id,txn,earned,currency,revision FROM sale WHERE earned>0 AND earned<=$3
    ON CONFLICT(source_txn_id) DO NOTHING`,[userId,txnId,amountMinor,currency]);
}

type Accrual={id:string;amount_minor:string;currency:string};
export class CommissionReviewChanged extends Error {}
function reviewKey(agent:string,rows:Accrual[]){
  const items=rows.map(r=>[r.id,r.currency,r.amount_minor].join("/")).sort();
  return createHash("sha256").update(JSON.stringify([agent,...items])).digest("hex");
}

// Keep a historical rate change from repricing orders that already earned a rebate.
export async function previewCommissions(agent:string){
  const rows=(await query<Accrual & {period:string;paid:boolean;order_id:string|null}>(
    `SELECT id,currency,amount_minor,paid,source_txn_id AS order_id,
       to_char(created_at AT TIME ZONE 'Africa/Lagos','YYYY-MM') AS period
       FROM agent_commissions WHERE agent_id=$1 ORDER BY created_at DESC,id`,[agent])).rows;
  const groups=new Map<string,{period:string;currency:string;orders:number;unpaid:number;paid:number}>();
  for(const r of rows){
    const key=r.period+"/"+r.currency;
    const group=groups.get(key)??{period:r.period,currency:r.currency,orders:0,unpaid:0,paid:0};
    if(r.order_id)group.orders++;
    const field=r.paid?"paid":"unpaid";
    group[field]+=Number(r.amount_minor);
    if(!Number.isSafeInteger(group[field])||Number(r.amount_minor)<=0)throw new CommissionReviewChanged();
    groups.set(key,group);
  }
  const payable=rows.filter(r=>!r.paid);
  return {periods:Array.from(groups.values()),review:payable.length?reviewKey(agent,payable):null};
}

// Each currency settles independently. A changed set of accruals requires fresh review.
export async function payAgentCommissions(agentId: string, adminActor: string, review?:string): Promise<{ journalId: string | null; paidMinor: number|null; amounts:Record<string,number> }> {
  requireProgramme();
  const { rows: agentRows } = await query<{ user_id: string }>(`SELECT user_id FROM agents WHERE id = $1`, [agentId]);
  const agentUserId = agentRows[0]?.user_id;
  if (!agentUserId) throw new Error("Agent not found");

  const result = await withTransaction(async (client) => {
    // Atomic claim: flip all unpaid commissions to paid and take them under a
    // row lock. A concurrent payout gets 0 rows back — so it can never double-pay.
    const claim = await client.query(
      `UPDATE agent_commissions SET paid = true WHERE agent_id = $1 AND paid = false
       RETURNING amount_minor, currency, id`,
      [agentId]
    );
    if(review!==undefined&&review!==reviewKey(agentId,claim.rows as Accrual[]))throw new CommissionReviewChanged();
    if (claim.rowCount === 0) return { journalId: null as string | null, paidMinor: 0, count: 0,amounts:{} };

    // Group by currency — an agent can earn both NGN and USD rebates, and each
    // currency must settle in its own balanced journal on its own float account.
    const byCurrency = new Map<string, number>();
    for (const r of claim.rows as { amount_minor: string; currency: string }[]) {
      const sum=(byCurrency.get(r.currency)??0)+Number(r.amount_minor);
      if(!Number.isSafeInteger(sum)||Number(r.amount_minor)<=0)throw new CommissionReviewChanged();
      byCurrency.set(r.currency,sum);
    }

    let journalId: string | null = null;

    for (const [currency, total] of byCurrency) {
      const floatAccountId = await getOrCreateAccount("user", agentUserId, currency, "agent_float");
      const expenseAccountId = await getOrCreateAccount("platform", null, currency, "expense");
      const posted = await postJournal(
        {
          journalType: "adjustment",
          description: `Agent commission payout (${currency})`,
          entries: [
            { accountId: expenseAccountId, amountMinor: -total, currency },
            { accountId: floatAccountId, amountMinor: total, currency },
          ],
        },
        client as never
      );
      journalId = posted.journalId;

    }
    return { journalId, paidMinor:byCurrency.size===1?[...byCurrency.values()][0]:null, amounts:Object.fromEntries(byCurrency), count: claim.rowCount };
  });

  if ((result.count??0) > 0) {
    await logAudit(adminActor, "agent_commissions_paid", "agent", agentId, {
      amounts:result.amounts,
      journalId: result.journalId,
      count: result.count,
    });
  }
  return { journalId: result.journalId, paidMinor: result.paidMinor,amounts:result.amounts };
}
