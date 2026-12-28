import {agentAdjustedFeeMinor} from "@/lib/agents/agentProgram";
import {withTransaction} from "@/lib/db";
import {access,digest,enabled,schedule,type Scope} from "./programme";
import {reviewAllows} from "@/lib/business/productReview";
export async function overview(s:Scope){
 return withTransaction(async c=>{
  const manager=await access(c,s,false);
  const approved=!s.business||await reviewAllows(s.business,"cards",c);
  const products=(await c.query("SELECT * FROM card_products WHERE active ORDER BY sort_order")).rows
   .filter(p=>manager&&approved&&enabled(!!s.business,p.form_factor,p.currency))
   .map(p=>({id:p.id,name:p.name,linked:p.wallet_linked,form:p.form_factor,currency:p.currency,fees:schedule(p),price:""}));
  for(const product of products){
   if(!s.business)product.fees.issue=await agentAdjustedFeeMinor(s.actor,product.fees.issue);
   product.price=digest({fees:product.fees,product:product.id,currency:product.currency,form:product.form,linked:product.linked});
  }
  const people=manager&&s.business?(await c.query(`SELECT id,full_name FROM users u WHERE identity_tier(u)>=2 AND (id=$1 OR EXISTS
    (SELECT 1 FROM business_team_members m WHERE m.user_id=u.id AND m.business_account_id=$2 AND m.status='active'))`,[s.actor,s.business])).rows:[];
  const rows=(await c.query(`SELECT p.id,p.generation,EXISTS(SELECT 1 FROM card_products WHERE id=p.product AND active) AS product_active,p.holder=$2 AS mine,p.wallet_linked,p.form,p.currency,p.fees,p.blocked,p.lost,p.shipping,p.per_purchase,p.monthly,p.categories,
    CASE WHEN p.expires_at<=now() AND p.state IN ('active','frozen') THEN 'expired' ELSE p.state END AS state,
    coalesce(a.last4,b.last4) AS ending,b.label,u.full_name,coalesce(v.balance_minor,0)::text AS available,
    coalesce((SELECT sum(amount-captured-released) FROM card_purchases WHERE profile=p.id),0)::text AS held,
    coalesce((SELECT json_agg(json_build_object('action',action,'state',state,'id',id,'review',EXISTS(SELECT 1 FROM card_issue_exceptions e WHERE e.instruction=card_instructions.id AND e.decision IS NULL))) FROM card_instructions
      WHERE profile=p.id AND state IN ('pending','unknown')),'[]') AS pending,
    coalesce((SELECT json_agg(t) FROM (SELECT action,amount,created_at FROM card_records WHERE profile=p.id ORDER BY created_at DESC LIMIT 30)t),'[]') AS history,
    coalesce((SELECT json_agg(json_build_object('id',id,'category',category,'captured',captured,'refunded',refunded,'due',refund_due,'disputed',disputed,'generation',generation,'claim',(SELECT state FROM card_claims WHERE purchase=card_purchases.id)))
      FROM card_purchases WHERE profile=p.id AND captured>0),'[]') AS purchases
    FROM card_profiles p LEFT JOIN cards a ON a.id=p.personal_id LEFT JOIN business_cards b ON b.id=p.company_id
    JOIN users u ON u.id=p.holder LEFT JOIN account_balances v ON v.account_id=CASE WHEN p.wallet_linked THEN p.wallet ELSE p.purse END
    WHERE owner_id=$1 AND (company_id IS NOT NULL)=$3 AND ($4 OR holder=$2) ORDER BY p.created_at DESC`,[s.business??s.actor,s.actor,!!s.business,manager])).rows;
  const costCentres=manager&&s.business?(await c.query("SELECT id,name FROM business_books.units WHERE company=$1 AND kind='Cost centre' AND NOT archived ORDER BY name",[s.business])).rows:[];
  return {manager,products,people,costCentres,cards:rows.map(p=>({...p,enabled:p.product_active&&approved&&enabled(!!s.business,p.form,p.currency)}))};
 });
}
