import { query,withTransaction } from "@/lib/db";

// Admin-side customer directory and account actions. Blocking a customer sets
// their status and revokes every session so the lockout is immediate (login
// already refuses non-active accounts). We never hard delete a customer with a
// financial history — an account is deactivated (status = closed), never removed.

export type CustomerStatus = "active" | "suspended" | "closed";

export interface CustomerRow {
  product:"personal"|"business"|"legacy";
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string;
  country_code: string;
  status: string;
  kyc_tier: number;
  kyc_status: string;
  ngn_minor: number;
  usd_minor: number;
  created_at: string;
}

export async function listCustomers(search: string | null, limit = 50): Promise<CustomerRow[]> {
  const params: unknown[] = [];
  let where = "";
  if (search) {
    params.push(`%${search}%`);
    where = `WHERE u.full_name ILIKE $1 OR u.email ILIKE $1 OR u.phone ILIKE $1 OR u.id::text ILIKE $1`;
  }
  params.push(limit);
  const { rows } = await query<CustomerRow>(
    `SELECT u.id, COALESCE(pa.product,CASE WHEN EXISTS(SELECT 1 FROM business_accounts b WHERE b.owner_user_id=u.id)
                OR EXISTS(SELECT 1 FROM business_team_members m WHERE m.user_id=u.id AND m.status='active')
                THEN 'legacy' ELSE 'personal' END) product, u.full_name, u.email, u.phone, u.country_code, u.status,
            u.kyc_tier, u.kyc_status, u.created_at,
            COALESCE((SELECT ab.balance_minor FROM ledger_accounts la
                        JOIN account_balances ab ON ab.account_id = la.id
                       WHERE la.owner_type='user' AND la.owner_id=u.id AND la.kind='wallet' AND la.currency='NGN'), 0) AS ngn_minor,
            COALESCE((SELECT ab.balance_minor FROM ledger_accounts la
                        JOIN account_balances ab ON ab.account_id = la.id
                       WHERE la.owner_type='user' AND la.owner_id=u.id AND la.kind='wallet' AND la.currency='USD'), 0) AS usd_minor
       FROM users u LEFT JOIN raviion_personal.portal_accounts pa ON pa.user_id=u.id
       ${where}
       ORDER BY u.created_at DESC
       LIMIT $${params.length}`,
    params
  );
  return rows.map((r) => ({ ...r, ngn_minor: Number(r.ngn_minor), usd_minor: Number(r.usd_minor) }));
}

export class CustomerNotFoundError extends Error {
  constructor() {
    super("Customer not found");
    this.name = "CustomerNotFoundError";
  }
}

export class UnsettledBusinessError extends Error {
  constructor(){super("Account kept open. Resolve the linked business balance, settlement or hold first.");}
}

// Serialise closure with business activity. A refusal commits the reason and
// owner notice only. Never move a balance or turn a pending item into success.
export async function setCustomerStatus(userId:string,status:CustomerStatus,actorId:string):Promise<void>{
  const changed=await withTransaction(async db=>{
    const current=(await db.query("SELECT status FROM users WHERE id=$1 FOR UPDATE",[userId])).rows[0];
    if(!current)throw new CustomerNotFoundError();
    if(current.status===status)return true;
    if(status==="closed"){
      const businesses=(await db.query("SELECT id FROM business_accounts WHERE owner_user_id=$1 ORDER BY id FOR UPDATE",[userId])).rows.map(r=>r.id);
      if(businesses.length){
        const accounts=(await db.query(`SELECT id FROM ledger_accounts WHERE owner_type='business'
          AND owner_id=ANY($1::uuid[]) ORDER BY id FOR UPDATE`,[businesses])).rows.map(r=>r.id);
        const balances=await db.query("SELECT balance_minor FROM account_balances WHERE account_id=ANY($1::uuid[]) ORDER BY account_id FOR UPDATE",[accounts]);
        const positive=balances.rows.some(r=>r.balance_minor!=="0")||(await db.query(`SELECT 1 FROM ledger_entries WHERE account_id=ANY($1::uuid[])
            GROUP BY account_id HAVING sum(amount_minor)<>0 LIMIT 1`,[accounts])).rowCount;
        const open=positive||(await db.query(`SELECT 1 WHERE
          EXISTS(SELECT 1 FROM ops_restrictions WHERE company=ANY($1::uuid[]) AND released_by IS NULL)
          OR EXISTS(SELECT 1 FROM commerce_attempts a JOIN commerce_runs r ON r.id=a.run WHERE r.company=ANY($1::uuid[]) AND a.state='unknown')
          OR EXISTS(SELECT 1 FROM commerce_receipts r JOIN commerce_invoices i ON i.id=r.invoice WHERE i.company=ANY($1::uuid[]) AND (r.state='review' OR i.disputed))
          OR EXISTS(SELECT 1 FROM ops_returns r JOIN commerce_receipts p ON p.id=r.receipt JOIN commerce_invoices i ON i.id=p.invoice WHERE i.company=ANY($1::uuid[]) AND r.state='pending')
          OR EXISTS(SELECT 1 FROM business_books.documents WHERE company=ANY($1::uuid[]) AND (disputed OR
             (kind IN ('invoice','bill') AND state='issued' AND total>paid+coalesce(credited,0))))
          OR EXISTS(SELECT 1 FROM business_books.payment_plans WHERE company=ANY($1::uuid[]) AND state='pending')
          OR EXISTS(SELECT 1 FROM business_books.transfers WHERE company=ANY($1::uuid[]) AND state='pending')`,[businesses])).rowCount;
        if(open){
          const reason=positive?"A linked business has an outstanding balance.":"A linked business has a pending settlement, dispute or account hold.";
          await db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'business_closure_blocked','user',$2,$3)`,
            [actorId,userId,{reason,from:current.status}]);
          await db.query(`INSERT INTO notifications(user_id,channel,kind,title,body,sent_at)
            SELECT $1,'in_app','support','Account closure on hold',$2,now() WHERE NOT EXISTS(
             SELECT 1 FROM notifications WHERE user_id=$1 AND title='Account closure on hold' AND body=$2 AND sent_at>now()-interval '1 hour')`,[userId,reason]);
          return false;
        }
      }
    }
    await db.query("UPDATE users SET status=$2,updated_at=now() WHERE id=$1",[userId,status]);
    if(status!=="active")await db.query("DELETE FROM sessions WHERE user_id=$1",[userId]);
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'customer_status_changed','user',$2,$3)",[actorId,userId,{from:current.status,to:status}]);
    return true;
  });
  if(!changed)throw new UnsettledBusinessError();
}
