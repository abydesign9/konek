import type {Pool} from "pg";
import {query,withTransaction} from "@/lib/db";
import {ForbiddenError} from "@/lib/admin/permissions";
import {simulationAllowed} from "@/lib/security/programmes";

type Client=Pick<Pool,"query">;
export class ExistingPayment extends Error {
  constructor(public id:string,public canRepeat:boolean){super("Check your earlier payment.");}
}

export async function guardPersonalOrder(c:Client,user:string,kind:string,target:string,amount:number,repeatOf?:string) {
  // Serialize distinct device keys before the order, hold and supplier call.
  await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["personal-payment:"+user+":"+kind]);
  const previous=(await c.query(`SELECT id,status,
    (status='delivered' AND NOT (type='electricity' AND COALESCE(recipient->>'meterType','prepaid')='prepaid' AND NULLIF(token,'') IS NULL)) AS repeatable
    FROM transactions WHERE user_id=$1 AND type=$2 AND recipient->>'businessAccountId' IS NULL
    AND lower(trim(CASE WHEN type='esim' THEN recipient->>'catalogProductId' ELSE recipient->>'phone' END))=lower(trim($3))
    AND (status IN ('pending_vendor','initiated') OR (status='delivered' AND
      ((amount_minor=$4 AND created_at>=now()-interval '10 minutes') OR
       (type='electricity' AND COALESCE(recipient->>'meterType','prepaid')='prepaid' AND NULLIF(token,'') IS NULL))))
    ORDER BY repeatable,created_at DESC,id DESC LIMIT 1`,[user,kind,target,amount])).rows[0];
  if(previous && (!previous.repeatable || previous.id!==repeatOf)) throw new ExistingPayment(previous.id,previous.repeatable);
}

export async function recoveryOrders(user:string) {
  const {rows}=await query(`SELECT t.id,t.type,t.status,t.created_at,t.amount_minor,t.currency,x.reason,
    right(t.recipient->>'phone',4) AS ending,
    (t.status IN ('initiated','pending_vendor') OR x.reason IS NOT NULL OR
      (ec.requested_at IS NOT NULL AND ec.refund_journal IS NULL)) AS outstanding
    FROM transactions t LEFT JOIN open_supplier_cases x ON t.id=x.txn_id
    LEFT JOIN esim_cancellations ec ON ec.txn_id=t.id
    WHERE t.user_id=$1 AND t.recipient->>'businessAccountId' IS NULL
      AND t.type IN ('airtime','data','electricity','cable','esim','esim_topup')
    ORDER BY outstanding DESC,t.created_at DESC LIMIT 50`,[user]);
  return rows.map(r=>({id:r.id,kind:r.type,status:r.status,reason:r.reason,
    when:new Date(r.created_at).toISOString(),minor:Number(r.amount_minor),currency:r.currency,
    ending:r.ending && /^[a-z0-9-]{4}$/i.test(r.ending)?r.ending:null,outstanding:r.outstanding}));
}

export async function supplierQueue(admin:string,claim?:{id:string;reason:string}) {
  if(!simulationAllowed()) throw new ForbiddenError("simulation");
  return withTransaction(async c=>{
    const allowed=await c.query(`SELECT a.id FROM admin_users a JOIN users u ON lower(u.email)=lower(a.email)
      JOIN admin_role_permissions p ON p.role_name=a.role WHERE a.id=$1 AND a.active AND u.status='active'
      AND p.permission_key='refunds.issue' FOR SHARE OF a,u,p`,[admin]);
    if(allowed.rowCount!==1) throw new ForbiddenError("refunds.issue");
    if(claim) {
      const result=await c.query(`INSERT INTO supplier_case_owners(txn_id,reason,assigned_to)
        SELECT txn_id,reason,$3 FROM open_supplier_cases WHERE txn_id=$1 AND reason=$2
        ON CONFLICT(txn_id,reason) DO UPDATE SET assigned_to=excluded.assigned_to,assigned_at=now()
        WHERE NOT EXISTS(SELECT 1 FROM admin_users a JOIN users u ON lower(a.email)=lower(u.email)
          JOIN admin_role_permissions p ON p.role_name=a.role WHERE a.id=supplier_case_owners.assigned_to
          AND a.active AND u.status='active' AND p.permission_key='refunds.issue') RETURNING txn_id`,[claim.id,claim.reason,admin]);
      if(!result.rowCount) throw new Error("Case already assigned or closed");
      await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'supplier_case_claimed','transaction',$2,$3)",
        [admin,claim.id,{reason:claim.reason}]);
    }
    return (await c.query(`SELECT x.txn_id AS id,x.type AS kind,x.reason,x.since,
      CASE WHEN a.id=$1 THEN 'mine' WHEN a.id IS NULL THEN 'open' ELSE 'assigned' END AS assignment
      FROM open_supplier_cases x LEFT JOIN supplier_case_owners o USING(txn_id,reason)
      LEFT JOIN admin_users a ON a.id=o.assigned_to AND a.active AND EXISTS
        (SELECT 1 FROM users u JOIN admin_role_permissions p ON p.role_name=a.role
         WHERE lower(u.email)=lower(a.email) AND u.status='active' AND p.permission_key='refunds.issue')
      ORDER BY (a.id IS NULL) DESC,x.since LIMIT 100`,[admin])).rows;
  });
}
