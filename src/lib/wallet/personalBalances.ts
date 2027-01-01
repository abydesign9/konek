import {query} from "@/lib/db";

const flags = {NGN:"🇳🇬", USD:"🇺🇸", GBP:"🇬🇧", EUR:"🇪🇺"};
type Currency = keyof typeof flags;

// Reading a dashboard must never provision an account. An absent cache is
// zero only for an existing wallet with no journal entries.
export async function personalBalances(owner:string) {
  const {rows}=await query<{currency:Currency; minor:string}>(`
    SELECT a.currency, coalesce(b.balance_minor,0)::text AS minor
    FROM ledger_accounts a LEFT JOIN account_balances b ON b.account_id=a.id
    WHERE a.owner_type='user' AND a.owner_id=$1 AND a.kind='wallet'
      AND a.currency IN ('NGN','USD','GBP','EUR')
      AND (b.balance_minor IS NOT NULL OR NOT EXISTS
        (SELECT 1 FROM ledger_entries e WHERE e.account_id=a.id))
    ORDER BY CASE a.currency WHEN 'NGN' THEN 1 WHEN 'USD' THEN 2 WHEN 'GBP' THEN 3 ELSE 4 END
  `,[owner]);
  return rows.map(({currency,minor})=>({currency,flag:flags[currency],minor}));
}
