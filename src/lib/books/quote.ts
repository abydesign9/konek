import {buyerFiles} from "./quoteFiles";
import {customerLogo} from "./branding";
import {createHash} from "node:crypto";
import {withTransaction} from "@/lib/db";
import {check} from "./math";
import {buyerDetails,today,type Body} from "./model";

export async function respond(token:unknown,action:unknown){
  check(typeof token==="string"&&/^[0-9a-f]{64}$/.test(token));
  check(action==="view"||action==="accept"||action==="decline");
  const digest=createHash("sha256").update(token).digest("hex");
  return withTransaction(async db=>{
    const {rows:[row]}=await db.query(`SELECT d.company,d.id,d.number,d.due::text,d.currency,d.total::float8,d.body,d.viewed_at
      FROM business_books.documents d
      JOIN business_books.config c ON c.company=d.company
      JOIN business_accounts b ON b.id=d.company JOIN users u ON u.id=b.owner_user_id
      JOIN business_books.contacts p ON p.company=d.company AND p.id=d.contact
      WHERE d.link_digest=$1 AND d.kind='quote' AND d.state='sent' AND d.due>=$2
      AND c.plan='standard' AND (b.kyb_status='verified' OR (b.management_only AND b.kyb_status='pending' AND u.kyc_status='verified' AND d.body->>'managementOnly'='true')) AND u.status='active' AND identity_tier(u)>=1 AND NOT p.archived
      AND NOT EXISTS (SELECT 1 FROM ops_restrictions h WHERE h.company=d.company AND h.released_by IS NULL)
      FOR UPDATE OF d`,[digest,today()]);
    check(row,"Link unavailable.",404);
    const {company,id,number,due,currency,total}=row;
    const b:Body=row.body;
    const state=action==="view"?"sent":action==="accept"?"accepted":"rejected";
    if(!row.viewed_at||action!=="view"){
      await db.query(`UPDATE business_books.documents SET viewed_at=coalesce(viewed_at,now()),state=$3,
        answered_at=CASE WHEN $3='sent' THEN NULL ELSE now() END,
        link_digest=CASE WHEN $3='sent' THEN link_digest ELSE NULL END WHERE company=$1 AND id=$2`,[company,id,state]);
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES('quote_link',$1,'business_books',$2,$3)",["quote_"+action,id,{businessId:company}]);
    }
    return {files:await buyerFiles(db,company,id),logo:await customerLogo(db,company,b.logo),number,due,currency,total,state,managementOnly:!!b.managementOnly,brand:b.brand,company:b.company,terms:b.terms,net:b.net,tax:b.tax,
      delivery:b.delivery,extra:b.extra,discount:b.discount,deposit:b.deposit,
      ...buyerDetails(b)};
  });
}
