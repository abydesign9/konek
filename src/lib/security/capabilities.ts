import {reviewAllows} from "@/lib/business/productReview";
import type { Pool } from "pg";
import {query,withTransaction} from "@/lib/db";
import {newOrdersAllowed} from "./programmes";
import { ForbiddenError } from "@/lib/admin/permissions";

export class ServiceClosed extends Error {
  constructor(){ super("New orders are unavailable. Existing records remain accessible."); }
}
export function audienceAllows(mode:string,cohort:string) {
  return ["internal","invited","public"].includes(cohort) && (mode==="public" ||
    (mode==="invited" && cohort!=="public") || (mode==="internal" && cohort==="internal"));
}

export async function marketplaceMode(service="esim_marketplace") {
  const {rows}=await query("SELECT mode,version,changed_at FROM service_controls WHERE service=$1",[service]);
  return rows[0]??{mode:"off",version:0,changed_at:null};
}

export async function checkMarketplace(userId:string,productId:string,supplierId:string,amount:number,client?:Pick<Pool,"query">) {
  if (!newOrdersAllowed() || !Number.isSafeInteger(amount) || amount<=0) throw new ServiceClosed();
  const sql=`SELECT s.mode,e.cohort FROM service_controls s JOIN marketplace_eligibility e ON e.user_id=$1
    JOIN users u ON u.id=e.user_id JOIN vendors v ON v.id=e.supplier_id
    WHERE s.service='esim_marketplace' AND e.product_id=$2 AND e.supplier_id=$3
    AND e.valid_until>clock_timestamp() AND e.max_ngn_minor>=$4 AND u.status='active'
    AND identity_tier(u)>=1 AND u.kyc_status='verified' AND v.enabled AND v.healthy AND NOT v.maintenance
    FOR SHARE OF s,e,u,v`;
  const args=[userId,productId,supplierId,amount];
  const {rows}=client?await client.query(sql,args):await query(sql,args);
  if (rows.length!==1 || !audienceAllows(rows[0].mode,rows[0].cohort)) throw new ServiceClosed();
}

// One-way control. Restoring access needs an independently reviewed release.
export async function pauseMarketplace(actor:string,version:number,mode:string,service="esim_marketplace") {
  if (!["esim_marketplace","business_distributions","education","education_referrals","invoices","payroll","invoice_api","education_agents"].includes(service)) throw new ServiceClosed();
  if (!Number.isSafeInteger(version) || !["maintenance","emergency"].includes(mode)) throw new ServiceClosed();
  return withTransaction(async client=>{
    const grant=await client.query(`SELECT 1 FROM admin_users a JOIN admin_role_permissions p ON a.role=p.role_name
      JOIN users u ON lower(u.email)=lower(a.email) WHERE a.id=$1 AND a.active AND u.status='active'
      AND p.permission_key='release.pause' FOR SHARE OF a,u,p`,[actor]);
    if (grant.rowCount!==1) throw new ForbiddenError("release.pause");
    const changed=await client.query(`UPDATE service_controls SET mode=$1,changed_at=now(),changed_by=$2,version=version+1
      WHERE service=$4 AND version=$3 AND mode NOT IN ('emergency','off') AND mode<>$1 RETURNING version`,[mode,actor,version,service]);
    if (!changed.rowCount) throw new ServiceClosed();
    await client.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
      VALUES ($1,'release_paused','service',$3,$2)`,[actor,{mode,version},service]);
    return changed.rows[0];
  });
}

export async function visiblePlans(userId:string) {
  if (!newOrdersAllowed()) return new Set<string>();
  const {rows}=await query(`SELECT s.mode,e.cohort,e.product_id FROM marketplace_eligibility e
    JOIN service_controls s ON s.service='esim_marketplace'
    JOIN users u ON u.id=e.user_id JOIN vendors v ON v.id=e.supplier_id
    WHERE e.user_id=$1 AND e.valid_until>now() AND u.status='active' AND u.kyc_status='verified'
      AND identity_tier(u)>=1 AND v.enabled AND v.healthy AND NOT v.maintenance`,[userId]);
  return new Set<string>(rows.filter(r=>audienceAllows(r.mode,r.cohort)).map(r=>r.product_id));
}

// Old catalogue IDs cannot establish the scoped product and supplier grant.
// Retain the old endpoints for compatibility, with new sales closed.
export function legacyEsimAllowed():boolean { return false; }

export async function checkDistribution(business:string,actor:string,amount:number,client?:Pick<Pool,"query">) {
  if (!newOrdersAllowed() || !Number.isSafeInteger(amount) || amount<=0) throw new ServiceClosed();
  const sql=`SELECT s.mode,e.cohort FROM service_controls s JOIN distribution_eligibility e ON e.business_id=$1
    WHERE s.service='business_distributions' AND e.actor_id=$2 AND e.max_ngn_minor>=$3
    AND e.revoked_at IS NULL AND e.valid_until>clock_timestamp()
 FOR SHARE OF s,e`;
  if (!await reviewAllows(business,"distributions",client)) throw new ServiceClosed();
  const args=[business,actor,amount];
  const {rows}=client?await client.query(sql,args):await query(sql,args);
  if (rows.length!==1 || !audienceAllows(rows[0].mode,rows[0].cohort)) throw new ServiceClosed();
}
