import { headers } from "next/headers";
import {getMembership as resolve, requireVerifiedBusiness as verify} from "./teamService";
export * from "./teamService";

// The header selects a workspace. Only the database can grant membership.
export async function getMembership(userId:string) {
  return resolve(userId,(await headers()).get("x-konek-workspace"));
}
export async function requireVerifiedBusiness(userId:string) {
  return verify(userId,(await headers()).get("x-konek-workspace"));
}

// Staff directory only. Never use this narrower management exception for money movement.
export async function employeeDirectoryAccess(userId:string){
  const gate=await requireVerifiedBusiness(userId);
  if(gate.ok||gate.code!=="kyb_pending")return gate;
  const membership=await getMembership(userId);
  if(!membership||membership.role!=="owner")return gate;
  const {query}=await import("@/lib/db");
  const active=await query(`SELECT 1 FROM business_accounts b JOIN users u ON u.id=b.owner_user_id
    WHERE b.id=$1 AND u.id=$2 AND b.management_only AND b.kyb_status='pending'
    AND u.status='active' AND u.kyc_status='verified' AND identity_tier(u)>=1
    AND NOT EXISTS(SELECT 1 FROM ops_restrictions WHERE company=b.id AND released_by IS NULL)`,[membership.businessAccountId,userId]);
  return active.rowCount?{ok:true as const,membership}:gate;
}
