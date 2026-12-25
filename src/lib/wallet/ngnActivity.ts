import { query } from "@/lib/db";
import { newOrdersAllowed } from "@/lib/security/programmes";

export type Movement={id:string;type:"fund_wallet"|"withdrawal";status:string;amount:string;
  ending:string|null;ready:boolean;cancelled:boolean;updated:string};

export async function ngnActivity(user:string) {
  const {rows}=await query<{available:string;held:string;pending:string;items:Movement[]}>(`
    WITH wallet AS (SELECT id FROM ledger_accounts WHERE owner_id=$1 AND owner_type='user' AND kind='wallet' AND currency='NGN'),
    personal AS (SELECT t.* FROM transactions t WHERE user_id=$1 AND currency='NGN'
      AND type IN ('fund_wallet','withdrawal') AND recipient->>'businessAccountId' IS NULL)
    SELECT COALESCE((SELECT balance_minor FROM account_balances WHERE account_id IN (SELECT id FROM wallet)),0)::text AS available,
      COALESCE((SELECT sum(amount_minor) FROM reservations WHERE wallet_account_id IN (SELECT id FROM wallet) AND status='held'),0)::text AS held,
      COALESCE((SELECT sum(amount_minor) FROM personal WHERE type='fund_wallet' AND status IN ('initiated','pending_vendor')),0)::text AS pending,
      COALESCE((SELECT json_agg(m) FROM (
        SELECT t.id,t.type,coalesce(r.state,t.status) AS status,t.amount_minor::text AS amount,t.updated_at AS updated,
          CASE WHEN t.recipient->>'accountNumberLast4' ~ '^[0-9]{4}$' THEN t.recipient->>'accountNumberLast4' END AS ending,
          COALESCE(i.state='ready' AND t.status='pending_vendor' AND $2,false) AS ready,
          COALESCE(i.state='cancelled',false) AS cancelled
        FROM personal t LEFT JOIN money_returns r ON r.txn=t.id LEFT JOIN ngn_funding_intents i ON i.txn_id=t.id AND i.user_id=t.user_id AND i.amount_minor=t.amount_minor
        ORDER BY (t.status IN ('initiated','pending_vendor')) DESC,t.updated_at DESC LIMIT 50
      ) m),'[]') AS items`,[user,newOrdersAllowed()]);
  return rows[0];
}
