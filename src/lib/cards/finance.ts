import {withTransaction} from "@/lib/db";
import {simulationAllowed} from "@/lib/security/programmes";

export async function cardCases(admin:string){
 if(!simulationAllowed())return null;
 return withTransaction(async c=>{
  const permission=await c.query(`SELECT a.id FROM admin_users a JOIN users u ON lower(u.email)=lower(a.email)
   JOIN admin_role_permissions r ON r.role_name=a.role WHERE a.id=$1 AND a.active AND u.status='active'
   AND r.permission_key='refunds.issue' FOR SHARE OF a,u,r`,[admin]);
  if(permission.rowCount!==1)return null;
  return (await c.query(`SELECT *,count(*) OVER() AS total FROM (
    SELECT i.id,i.action AS kind,i.state,i.amount+i.fee AS amount,p.currency,i.created_at
    FROM card_instructions i JOIN card_profiles p ON p.id=i.profile WHERE i.state IN ('unknown','pending')
    UNION ALL
    SELECT j.purchase,'dispute',j.state,t.captured-t.refunded,p.currency,j.created_at
    FROM card_claims j JOIN card_purchases t ON t.id=j.purchase JOIN card_profiles p ON p.id=t.profile WHERE j.state='open'
  ) cases ORDER BY created_at,id LIMIT 50`)).rows;
 });
}
