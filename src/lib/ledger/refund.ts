import { withTransaction } from "@/lib/db";
import { postJournal } from "@/lib/ledger/postJournal";
import type { Pool } from "pg";
import { ForbiddenError } from "@/lib/admin/permissions";


export class TransactionNotRefundableError extends Error {
  constructor(status: string) {
    super(`Refund blocked: ${status}`);
    this.name = "TransactionNotRefundableError";
  }
}

interface NetEntryRow {
  account_id: string;
  currency: string;
  net: string;
}

// Reverses the *net* ledger effect of a transaction as a brand-new balanced
// journal — the original journals are never edited or deleted. Netting across
// all of the transaction's journals (rather than reversing one journal_id)
// keeps refunds correct even when a transaction posts more than one journal
// (e.g. reserve + settle).
//
// Atomic + idempotent: the status transition delivered -> refunded is claimed
// with a single guarded UPDATE inside the same transaction that posts the
// reversal. Concurrent callers race on that UPDATE; only the one that flips the
// row from 'delivered' proceeds, so a transaction can never be refunded twice
// and a mid-way crash rolls back the whole unit.
export async function refundTransaction(txnId: string, adminActor: string): Promise<{ journalId: string }> {
  // Legacy ledger characterisation tests only. No standalone live reversal.
  if (process.env.NODE_ENV !== "test") throw new ForbiddenError("independent refund approval");
  return withTransaction(client => reverse(client,txnId,adminActor));
}

type Client = Pick<Pool,"query">;
async function reverse(client:Client,txnId:string,adminActor:string) {
    const claim = await client.query<{ status: string }>(
      `UPDATE transactions
         SET status = 'refunded', updated_at = now()
       WHERE id = $1 AND status = 'delivered'
       RETURNING user_id, status`,
      [txnId]
    );

    if (claim.rowCount === 0) {
      // Either it doesn't exist or it isn't in a refundable state (already
      // refunded / failed / still pending). Report the actual status.
      const { rows } = await client.query<{ status: string }>(
        `SELECT status FROM transactions WHERE id = $1`,
        [txnId]
      );
      if (rows.length === 0) throw new Error("Transaction not found");
      throw new TransactionNotRefundableError(rows[0].status);
    }
    const claimedUserId = (claim.rows[0] as unknown as { user_id: string }).user_id;

    const { rows: nets } = await client.query<NetEntryRow>(
      `SELECT e.account_id, e.currency, SUM(e.amount_minor)::bigint AS net
         FROM ledger_entries e
         JOIN journals j ON j.id = e.journal_id
        WHERE j.txn_id = $1
        GROUP BY e.account_id, e.currency
       HAVING SUM(e.amount_minor) <> 0`,
      [txnId]
    );

    if (nets.length === 0) {
      // A delivered transaction with no net ledger effect is a data-integrity
      // problem — fail loudly rather than silently "refund" nothing.
      throw new Error(`Transaction ${txnId} has no ledger entries to reverse`);
    }

    const { journalId } = await postJournal(
      {
        txnId,
        journalType: "refund",
        description: `Refund of txn ${txnId}`,
        entries: nets.map((n) => ({
          accountId: n.account_id,
          amountMinor: -Number(n.net),
          currency: n.currency,
        })),
      },
      client as never
    );

    await client.query(
      `INSERT INTO transaction_events (txn_id, from_status, to_status, detail)
       VALUES ($1, 'delivered', 'refunded', $2)`,
      [txnId, JSON.stringify({ reversalJournalId: journalId, admin: adminActor })]
    );

    await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'refund','transaction',$2,$3)",
      [adminActor,txnId,{ reversalJournalId:journalId,userId:claimedUserId }]);
    return { journalId };
}

async function finance(client: Client,id:string) {
  const grant = await client.query(`SELECT a.email FROM admin_users a
    JOIN users u ON lower(u.email)=lower(a.email)
    JOIN admin_role_permissions p ON p.role_name=a.role
    WHERE a.id=$1 AND a.active AND u.status='active' AND p.permission_key='refunds.issue'
    FOR SHARE OF a,u,p`,[id]);
  if (grant.rowCount !== 1) throw new ForbiddenError("refunds.issue");
  return String(grant.rows[0].email).toLowerCase();
}

export type RefundAction =
  | {action:"inspect"}
  | {action:"request"; amountMinor:number; reason:string; evidence:string; destination:"wallet"|"external_refund"|"chargeback"}
  | {action:"approve"; caseId:string};

export async function reviewRefund(txnId:string,adminId:string,input:RefundAction) {
  return withTransaction(async client=>{
    const actor = await finance(client,adminId);
    const txn = (await client.query("SELECT * FROM transactions WHERE id=$1 FOR UPDATE",[txnId])).rows[0];
    const fail = (reason:string):never => {throw new TransactionNotRefundableError(reason);};
    if (!txn || txn.status !== "delivered" || !txn.journal_id ||
        ["withdrawal","fund_wallet","dollar_inflow","va_inflow","fx_convert","fx_conversion"].includes(txn.type))
      return fail(txn?.status ?? "missing");
    const total=Number(txn.amount_minor);
    if (!Number.isSafeInteger(total) || total<=0) return fail("invalid amount");
    const legacy=(await client.query("SELECT * FROM refund_requests WHERE txn_id=$1 FOR UPDATE",[txnId])).rows[0];
    if (legacy && (legacy.approved_by || legacy.owner_id!==txn.user_id || legacy.original_journal!==txn.journal_id ||
        legacy.currency!==txn.currency || legacy.amount_minor!==txn.amount_minor)) return fail("legacy review required");
    const {rows:[{paid}]}=await client.query("SELECT COALESCE(sum(amount_minor),0) AS paid FROM refund_cases WHERE txn_id=$1 AND approved_by IS NOT NULL",[txnId]);
    const remaining=total-Number(paid);
    if (!Number.isSafeInteger(remaining) || remaining<=0) return fail("already returned");
    const {rows:entries}=await client.query(`SELECT a.id,a.owner_type,a.owner_id,a.kind,a.currency,
      sum(e.amount_minor) AS net, bool_or(j.id=$2 AND j.journal_type IN ('purchase','reservation','settlement')) AS linked,
      bool_or(e.amount_minor=-$3::bigint AND j.journal_type IN ('purchase','reservation')) AS debit
      FROM ledger_entries e JOIN journals j ON j.id=e.journal_id JOIN ledger_accounts a ON a.id=e.account_id
      WHERE j.txn_id=$1 GROUP BY a.id HAVING sum(e.amount_minor)<>0`,[txnId,txn.journal_id,total]);
    const wallet=entries.find(e=>e.kind==="wallet" && e.debit);
    const source=entries.find(e=>e.kind!=="wallet" && ["vendor","platform"].includes(e.owner_type));
    const business=txn.recipient?.businessAccountId;
    const ownerOk=wallet && (business ? wallet.owner_type==="business" && wallet.owner_id===business &&
      (await client.query("SELECT 1 FROM business_accounts WHERE id=$1 AND owner_user_id=$2 FOR SHARE",[business,txn.user_id])).rowCount :
      wallet.owner_type==="user" && wallet.owner_id===txn.user_id);
    const {rows:[{credited}]}=await client.query("SELECT COALESCE(sum(amount_minor),0) AS credited FROM refund_cases WHERE txn_id=$1 AND journal_id IS NOT NULL",[txnId]);
    const outstanding=total-Number(credited);
    if (!ownerOk || !source || entries.length!==2 || !entries.some(e=>e.linked) ||
        entries.some(e=>e.currency!==txn.currency) || Number(wallet.net)!==-outstanding ||
        Number(source.net)!==outstanding) return fail("unmatched debit");
    const pending=(await client.query("SELECT * FROM refund_cases WHERE txn_id=$1 AND approved_by IS NULL FOR UPDATE",[txnId])).rows[0];
    const cancel=txn.type==="esim"?(await client.query("SELECT * FROM esim_cancellations WHERE txn_id=$1 FOR UPDATE",[txnId])).rows[0]:null;
    if(cancel && (!cancel.credit_ref || cancel.refund_journal || cancel.original_journal!==txn.journal_id ||
        cancel.order_ref!==txn.vendor_ref || cancel.provider!==txn.vendor || cancel.amount_minor!==txn.amount_minor ||
        cancel.currency!==txn.currency || remaining!==total || business ||
        !(await client.query("SELECT 1 FROM esims WHERE txn_id=$1 AND user_id=$2 AND status='revoked' AND provider=$3 AND iccid=$4 FOR SHARE",
          [txnId,txn.user_id,txn.vendor,txn.token])).rowCount)) return fail("await matched supplier cancellation credit");
    const summary={creditRef:cancel?.credit_ref,currency:txn.currency,remainingMinor:remaining,totalMinor:total,business:!!business};
    if (input.action==="inspect") return {...summary,pending:pending ? {
      id:pending.id,amountMinor:Number(pending.amount_minor),destination:pending.destination,reason:pending.reason,
      evidence:pending.evidence,canApprove:pending.requested_by!==adminId,
      nextUpdate:new Date(new Date(pending.created_at).getTime()+86400000).toISOString()
    }:null};
    if (input.action==="approve" && (!pending || pending.id!==input.caseId)) return fail("stale request");
    if (input.action==="request" && pending) return fail("approval pending");
    const amount=input.action==="request"?input.amountMinor:Number(pending.amount_minor);
    const destination=input.action==="request"?input.destination:pending.destination;
    const evidence=input.action==="request"?input.evidence:pending.evidence;
    if (!Number.isSafeInteger(amount) || amount<=0 || amount>remaining) return fail("invalid or excessive amount");
    if(cancel && (destination!=="wallet" || amount!==total || evidence!==cancel.credit_ref ||
        (input.action==="request"?input.reason:pending.reason)!=="provider_return")) return fail("use the exact cancellation credit");
    const {rows:proofs}=await client.query(`SELECT c.* FROM confirmed_returns c WHERE c.txn_id=$1 AND NOT EXISTS
      (SELECT 1 FROM refund_cases f WHERE f.confirmation_id=c.id AND f.approved_by IS NOT NULL) FOR SHARE`,[txnId]);
    const proof=proofs.find(p=>p.event_ref===evidence && p.kind===destination && p.provider===txn.vendor &&
      p.provider_ref===txn.vendor_ref && p.owner_id===txn.user_id && p.currency===txn.currency && Number(p.amount_minor)===amount);
    if (destination==="wallet" ? proofs.length>0 : !proof || proofs.length!==1) return fail("external evidence needs reconciliation");
    if (input.action==="request") {
      if (typeof evidence!=="string" || !/^[A-Za-z0-9_.:-]{6,100}$/.test(evidence) ||
          !["duplicate","service_failure","provider_return","dispute"].includes(input.reason) ||
          !["wallet","chargeback","external_refund"].includes(destination)) return fail("invalid evidence or reason");
      if (legacy && (legacy.requested_by!==adminId || amount!==total || destination!=="wallet")) return fail("original requester must supply evidence");
      const result=await client.query(`INSERT INTO refund_cases(txn_id,original_journal,wallet_id,owner_id,currency,
        amount_minor,reason,evidence,destination,confirmation_id,requested_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING RETURNING id`,
        [txnId,txn.journal_id,wallet.id,txn.user_id,txn.currency,amount,input.reason,evidence,destination,proof?.id??null,adminId]);
      if (!result.rowCount) return fail("duplicate evidence");
      const caseId=result.rows[0].id;
      await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'refund_requested','transaction',$2,$3)",
        [actor,txnId,{caseId,amount,destination,currency:txn.currency}]);
      return {caseId,remainingMinor:remaining};
    }
    if (pending.requested_by===adminId || await finance(client,pending.requested_by)===actor)
      throw new ForbiddenError("independent refund approval");
    if (pending.owner_id!==txn.user_id || pending.original_journal!==txn.journal_id || pending.wallet_id!==wallet.id ||
        pending.currency!==txn.currency || pending.confirmation_id!==(proof?.id??null)) return fail("changed instruction");
    const journalId=destination==="wallet" ? (await postJournal({txnId,journalType:"refund",description:"Wallet refund "+pending.id,
      entries:[{accountId:source.id,currency:txn.currency,amountMinor:-amount},
        {accountId:wallet.id,currency:txn.currency,amountMinor:amount}]},client)).journalId : null;
    await client.query("UPDATE refund_cases SET approved_by=$2,approved_at=now(),journal_id=$3 WHERE id=$1",[pending.id,adminId,journalId]);
    if(cancel) await client.query("UPDATE esim_cancellations SET refund_journal=$2 WHERE txn_id=$1",[txnId,journalId]);
    if (legacy) await client.query("UPDATE refund_requests SET approved_by=$2,approved_at=now() WHERE txn_id=$1",[txnId,adminId]);
    const status=remaining===amount?"refunded":"delivered";
    await client.query("UPDATE transactions SET status=$2,updated_at=now() WHERE id=$1",[txnId,status]);
    const detail={caseId:pending.id,journalId,destination,amountMinor:amount,remainingMinor:remaining-amount,currency:txn.currency};
    await client.query("INSERT INTO transaction_events(txn_id,from_status,to_status,detail) VALUES ($1,'delivered',$2,$3)",[txnId,status,detail]);
    await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'refund_approved','transaction',$2,$3)",[actor,txnId,detail]);
    return detail;
  });
}
