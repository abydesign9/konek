import { financialAccess } from "@/lib/business/financialAccess";
import { ForbiddenRoleError } from "@/lib/business/teamService";
import { withTransaction } from "@/lib/db";
import { sendPushToUser } from "@/lib/push/webPush";

// Claims expire after a crash. The attempt number fences stale completions.
// Never call payout, FX or ledger operations from this worker.
async function claimNotice() {
  return withTransaction(async client => {
    const { rows: [job] } = await client.query(`
      SELECT n.*, p.kind, p.actor_id, p.owner_id, a.outcome, a.provider
      FROM adjustment_notices n JOIN payout_attempts p USING(reference)
      JOIN payout_adjustments a USING(reference)
      WHERE n.state IN ('pending','sending') AND n.due_at <= now()
      ORDER BY n.due_at,n.reference LIMIT 1 FOR UPDATE OF n SKIP LOCKED`);
    if (!job) return null;
    const { reference, attempts } = job;
    if (attempts >= 5) {
      await client.query("UPDATE adjustment_notices SET state='review',updated_at=now() WHERE reference=$1",[reference]);
      await client.query(`INSERT INTO financial_reviews(provider,reference,reason)
        VALUES ($1,$2,'adjustment_push_unconfirmed') ON CONFLICT DO NOTHING`,[job.provider,reference]);
      return { state: "review" } as const;
    }

    const personal = job.kind === "withdrawal";
    const userId = personal ? job.owner_id : job.actor_id;
    const active = await client.query("SELECT 1 FROM users WHERE id=$1 AND status='active' FOR SHARE",[userId]);
    const prefs = await client.query("SELECT push_enabled FROM notification_preferences WHERE user_id=$1 FOR SHARE",[userId]);
    let allowed = !!active.rowCount && prefs.rows[0]?.push_enabled !== false;
    if (allowed && !personal) {
      try { await financialAccess(job.owner_id,userId,"pay",client); }
      catch (e) {
        if (!(e instanceof ForbiddenRoleError)) throw e;
        allowed = false;
      }
    }
    if (!allowed) {
      await client.query("UPDATE adjustment_notices SET state='suppressed',updated_at=now() WHERE reference=$1",[reference]);
      return { state: "suppressed" } as const;
    }

    const title = "Payment " + job.outcome;
    const body = "Funds were credited back to " + (personal ? "your wallet." : "the business wallet.");
    const id = job.notification_id ?? (await client.query(`
      INSERT INTO notifications(user_id,channel,kind,title,body)
      VALUES ($1,'push','txn_receipt',$2,$3) RETURNING id`,[userId,title,body])).rows[0].id;
    await client.query(`UPDATE adjustment_notices SET state='sending',attempts=attempts+1,
      notification_id=$2,due_at=now()+interval '5 minutes',updated_at=now() WHERE reference=$1`,[reference,id]);
    return { state: "sending", reference, attempt: attempts+1, id, userId, title, body } as const;
  });
}

export async function dispatchAdjustmentNotices() {
  const counts = { accepted: 0, retry: 0, suppressed: 0, review: 0 };
  for (let i=0; i<25; i++) {
    const job = await claimNotice();
    if (!job) break;
    if (job.state !== "sending") {
      counts[job.state]++;
      continue;
    }
    const accepted = await sendPushToUser(job.userId, {
      title: job.title, body: job.body, url: "/notifications", tag: job.id,
    }).catch(() => 0) > 0;
    const changed = await withTransaction(async client => {
      const result = await client.query(`UPDATE adjustment_notices
        SET state=$3,updated_at=now(),due_at=now()+CASE WHEN attempts=5 THEN interval '0'
          ELSE interval '1 minute' * power(2,attempts-1) END
        WHERE reference=$1 AND state='sending' AND attempts=$2 RETURNING notification_id`,
        [job.reference,job.attempt,accepted ? "accepted" : "pending"]);
      if (!result.rowCount) return false;
      if (accepted) await client.query("UPDATE notifications SET sent_at=now() WHERE id=$1",[job.id]);
      return true;
    });
    if (changed) counts[accepted ? "accepted" : "retry"]++;
  }
  return counts;
}
