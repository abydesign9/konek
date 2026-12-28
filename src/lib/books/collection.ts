import {checkout} from "./testCheckout";
import {createHash} from "node:crypto";
import {withTransaction} from "@/lib/db";
import {simulationAllowed} from "@/lib/security/programmes";
import {check} from "./math";
import {today,type Body} from "./model";
import {outstanding} from "./balances";

// Link possession allows a limited view only. Never accept a client settlement,
// a destination account, a recipient ID or a payment reference here.
export async function reviewInvoice(token:unknown,action:unknown,user:string|null,testCommand?:unknown){
  check(typeof token==="string"&&/^[a-f0-9]{64}$/.test(token));
  check(action==="view"||action==="subscribe"||action==="unsubscribe");
  const digest=createHash("sha256").update(token).digest("hex");
  return withTransaction(async db=>{
    const {rows:[d]}=await db.query(`SELECT b.owner_user_id AS owner_id,d.company,d.id,d.number,d.due::text,d.issued::text,d.currency,
      d.total::float8,d.paid::float8,d.credited::float8,d.body,d.reminder_days,d.reminder_user,d.viewed_at,
      EXISTS(SELECT 1 FROM users r JOIN personal_access a ON a.user_id=r.id
       WHERE r.id=$2 AND r.status='active' AND lower(r.email)=lower(d.body->>'email') AND
       lower(r.email)=lower(p.details->>'email')) AS eligible
      FROM business_books.documents d JOIN business_books.contacts p ON p.company=d.company AND p.id=d.contact
      JOIN business_books.config c ON c.company=d.company JOIN business_accounts b ON b.id=d.company
      JOIN users u ON u.id=b.owner_user_id
      WHERE d.kind='invoice' AND d.state='issued' AND d.link_digest=$1 AND d.request_expires_at>now()
       AND NOT d.disputed AND NOT p.archived AND c.plan='standard' AND (b.kyb_status='verified' OR (b.management_only AND b.kyb_status='pending' AND u.kyc_status='verified' AND d.body->>'managementOnly'='true'))
       AND u.status='active' AND identity_tier(u)>=1 AND NOT EXISTS
        (SELECT 1 FROM ops_restrictions h WHERE h.company=d.company AND h.released_by IS NULL)
      FOR UPDATE OF d`,[digest,user]);
    check(d,"Link unavailable.",404);
    const {company,id,number,issued,due,currency,total,paid,credited}=d;
    const b:Body=d.body,balance=outstanding(d);
    check(!testCommand||action==="view");
    const simulation=await checkout(db,d,user,balance,testCommand);
    const canFollow=simulationAllowed()&&d.eligible&&balance>0&&d.reminder_days.length>0;
    let following=!!user&&user===d.reminder_user;
    if(action!=="view"){
      check(user&&(action==="subscribe"?canFollow:following),"Unavailable.",403);
      following=action==="subscribe";
      await db.query("UPDATE business_books.documents SET reminder_user=$3 WHERE company=$1 AND id=$2",[company,id,following?user:null]);
    }
    if(!d.viewed_at||action!=="view"){
      await db.query("UPDATE business_books.documents SET viewed_at=coalesce(viewed_at,now()) WHERE company=$1 AND id=$2",[company,id]);
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,$2,'business_books',$3,$4)",
        [user||"invoice_link","invoice_"+action,id,{businessId:company}]);
    }
    const receipts=(await db.query(`SELECT receipt_no::text,amount::float8,method,created_at,balance_after::float8,issuer_role
      FROM business_books.payments WHERE company=$1 AND document=$2 AND reversed_at IS NULL ORDER BY created_at DESC`,[company,id])).rows as
      {receipt_no:string;amount:number;method:string;created_at:string;balance_after:number;issuer_role:string}[];
    return {simulation,number,issued,due,currency,total,paid,credited,balance,managementOnly:!!b.managementOnly,brand:b.brand,company:b.company,receipts,
      tax:b.tax,delivery:b.delivery,extra:b.extra,discount:b.discount,deposit:Math.min(balance,Math.max(0,b.deposit-paid)),
      lines:b.lines.map(({name,unit,quantity,price,discount})=>({name,unit,quantity,price,discount})),
      canFollow:Boolean(canFollow),following,days:d.reminder_days as number[]};
  });
}

// Use the same document lock as payments, disputes and opt-out. A retry cannot
// insert two notifications. A skipped event can still deliver later that UTC day.
export async function invoiceReminders(){
  if(!simulationAllowed()||process.env.BUSINESS_BOOKS!=="true")return 0;
  const day=today();
  return withTransaction(async db=>{
    const {rows}=await db.query(`SELECT d.company,d.id,$1::date-d.due AS offset_days
      FROM business_books.documents d
      WHERE d.kind='invoice' AND d.state='issued' AND d.total>d.paid+d.credited
        AND d.due BETWEEN $1::date-30 AND $1::date+7 AND cardinality(d.reminder_days)>0
        AND ($1::date-d.due)=ANY(d.reminder_days)
        AND NOT EXISTS(SELECT 1 FROM business_books.reminder_events e WHERE e.company=d.company
          AND e.document=d.id AND e.day_offset=$1::date-d.due AND e.outcome='delivered')
      ORDER BY (d.reminder_user IS NOT NULL AND d.request_expires_at>now() AND NOT d.disputed) DESC NULLS LAST,
        (SELECT count(*) FROM business_books.reminder_events e WHERE e.company=d.company
        AND e.document=d.id AND e.day_offset=$1::date-d.due),d.id LIMIT 100 FOR UPDATE OF d SKIP LOCKED`,[day]);
    let sent=0;
    for(const row of rows){
      const args=[row.company,row.id,row.offset_days];
      const {rows:[target]}=await db.query(`SELECT d.reminder_user,d.number,d.due::text,
        CASE WHEN d.disputed THEN 'disputed'
         WHEN c.plan<>'standard' OR NOT (b.kyb_status='verified' OR (b.management_only AND b.kyb_status='pending' AND u.kyc_status='verified' AND coalesce(d.body->>'managementOnly','')='true')) OR u.status<>'active' OR coalesce(identity_tier(u),0)<1
          OR EXISTS(SELECT 1 FROM ops_restrictions h WHERE h.company=d.company AND h.released_by IS NULL) THEN 'paused'
         WHEN p.archived OR d.link_digest IS NULL OR d.request_expires_at IS NULL OR d.request_expires_at<=now() THEN 'link unavailable'
         WHEN d.reminder_user IS NULL THEN 'no consent'
         WHEN NOT EXISTS(SELECT 1 FROM users r JOIN personal_access a ON a.user_id=r.id
           WHERE r.id=d.reminder_user AND r.status='active' AND lower(r.email)=lower(d.body->>'email')
            AND lower(r.email)=lower(p.details->>'email')) THEN 'inactive recipient'
         ELSE 'delivered' END AS outcome
        FROM business_books.documents d JOIN business_books.config c ON c.company=d.company
        JOIN business_accounts b ON b.id=d.company JOIN users u ON u.id=b.owner_user_id
        JOIN business_books.contacts p ON p.company=d.company AND p.id=d.contact
        WHERE d.company=$1 AND d.id=$2 AND d.state='issued' AND d.total>d.paid+d.credited
         AND $3=ANY(d.reminder_days)`,args);
      if(!target)continue;
      const result=await db.query(`INSERT INTO business_books.reminder_events(company,document,day_offset,outcome)
        VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING document`,[...args,target.outcome]);
      if(result.rowCount&&target.outcome==="delivered"){
        await db.query(`INSERT INTO notifications(user_id,channel,kind,title,body,sent_at)
          VALUES($1,'in_app','support','Invoice reminder',$2,now())`,
          [target.reminder_user,"Invoice "+target.number+" · Due "+target.due+". Check your private invoice link for the current balance."]);
        sent++;
      }
    }
    return sent;
  });
}
