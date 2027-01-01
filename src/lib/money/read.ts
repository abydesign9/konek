import {query} from "@/lib/db";
import {newOrdersAllowed} from "@/lib/security/programmes";
export async function history(owner:string){
  const {rows}=await query(`SELECT t.id,t.created_at,t.currency,t.type,t.amount_minor::text AS net,
    coalesce(t.recipient->>'grossMinor',t.amount_minor::text) AS gross,coalesce(t.recipient->>'feeMinor','0') AS fee,
    coalesce(r.state,t.status) AS state,r.created_at AS return_date
    FROM transactions t LEFT JOIN money_returns r ON r.txn=t.id WHERE t.user_id=$1 AND t.recipient->>'businessAccountId' IS NULL
    AND t.type IN ('dollar_inflow','va_inflow','fund_wallet','request_credit','withdrawal') ORDER BY t.created_at DESC`,[owner]);
  return rows;
}
export async function dashboard(owner:string){
  const enabled=newOrdersAllowed();
  const accounts=await query(`SELECT v.id,v.currency,v.payer_class,v.receive_until,u.full_name,v.account_number,v.bank_name,v.routing_number
    FROM virtual_accounts v JOIN users u ON u.id=v.user_id WHERE $2 AND v.user_id=$1 AND v.provider='mock_fincra'
    AND v.status='active' AND v.receive_until>clock_timestamp() AND v.receive_generation=u.identity_generation AND identity_tier(u)>=2`,[owner,enabled]);
  const balances=await query(`SELECT code,
    coalesce((SELECT balance_minor FROM ledger_accounts a JOIN account_balances b ON b.account_id=a.id
      WHERE a.owner_id=$1 AND a.owner_type='user' AND a.kind='wallet' AND a.currency=code),0)::text AS available,
    (coalesce((SELECT sum(CASE WHEN state='reserved' THEN gross ELSE net END) FROM money_quotes WHERE owner_id=$1
      AND ((source=code AND state='reserved') OR (code='NGN' AND state='converted' AND beneficiary IS NOT NULL))),0)
      +coalesce((SELECT sum(amount_minor) FROM reservations r JOIN ledger_accounts w ON w.id=r.wallet_account_id
        WHERE r.user_id=$1 AND w.owner_type='user' AND w.owner_id=$1 AND w.kind='wallet'
          AND r.currency=code AND w.currency=code AND r.status='held'),0))::text AS held,
    (coalesce((SELECT sum((receipt->>'amountMinor')::bigint-(receipt->>'feeMinor')::bigint) FROM money_lab_receipts m
      WHERE $2 AND owner_id=$1 AND receipt->>'currency'=code AND NOT EXISTS(SELECT 1 FROM virtual_account_inflows WHERE provider_ref=m.reference)),0)
      +coalesce((SELECT sum(amount_minor) FROM transactions WHERE user_id=$1 AND type='fund_wallet' AND currency=code
        AND status IN ('initiated','pending_vendor') AND recipient->>'businessAccountId' IS NULL),0))::text AS pending
    FROM unnest(ARRAY['USD','GBP','EUR','NGN']) code`,[owner,enabled]);
  const beneficiaries=await query("SELECT id,display_name,ending,destination FROM money_beneficiaries WHERE owner_id=$1 AND saved AND NOT retired",[owner]);
  const requests=await query(`SELECT id,payee,amount,purpose,currency,expires_at,txn,
    CASE WHEN expires_at<=now() AND state='open' THEN 'expired' ELSE state END AS state,
    CASE WHEN expires_at>now() AND state='open' AND $2 THEN token END AS token
    FROM money_requests WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 30`,[owner,enabled]);
  const quotes=await query(`SELECT q.id,source,gross,fee,rate,net,recipient,ending,destination,purpose,expires_at,accepted_at,provider,
    CASE WHEN state='quoted' AND expires_at<=now() THEN 'expired' ELSE state END AS state,
    (SELECT json_agg(json_build_object('stage',stage,'at',created_at) ORDER BY created_at) FROM money_events WHERE quote_id=q.id) AS events
    FROM money_quotes q WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 50`,[owner]);
  const sender=(await query("SELECT country_code IN ('GB','UK') AND identity_tier(u)>=2 AS eligible FROM users u WHERE id=$1",[owner])).rows[0];
  return {enabled,ukSender:enabled&&sender?.eligible===true,accounts:accounts.rows,balances:balances.rows,recipients:beneficiaries.rows,requests:requests.rows,quotes:quotes.rows,history:(await history(owner)).slice(0,30)};
}
export async function statement(owner:string){
  const lines=["Reference,UTC,Kind,Currency,Gross minor,Fee minor,Net minor,Status"];
  for(const t of await history(owner)){
    lines.push([t.id,t.created_at.toISOString(),t.type,t.currency,t.gross,t.fee,t.net,t.return_date?"delivered":t.state].join(","));
    if(t.return_date) lines.push([t.id,t.return_date.toISOString(),"return",t.currency,t.state==="returned"?-t.gross:0,t.state==="returned"?-t.fee:0,t.state==="returned"?-t.net:0,t.state].join(","));
  }
  const events=await query(`SELECT q.id,e.created_at,e.stage,q.source,q.gross,q.fee,q.net,q.beneficiary FROM money_quotes q
    JOIN money_events e ON e.quote_id=q.id WHERE q.owner_id=$1 ORDER BY e.created_at`,[owner]);
  for(const e of events.rows){
    const prefix=[e.id,e.created_at.toISOString(),e.stage];
    if(e.stage==="reserved"||e.stage==="failed") lines.push([...prefix,e.source,e.gross,0,e.stage==="reserved"?-e.gross:e.gross,e.stage].join(","));
    if(e.stage==="converted") lines.push([...prefix,e.source,e.gross,e.fee,0,"converted_from_hold"].join(","));
    if(["converted","sent","returned","payout_failed"].includes(e.stage)) lines.push([...prefix,"NGN",e.net,0,e.stage==="sent"||e.stage==="converted"&&e.beneficiary?0:e.net,e.stage].join(","));
  }
  return lines.join("\r\n");
}
