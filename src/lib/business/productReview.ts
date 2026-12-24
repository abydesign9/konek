import type {Pool} from "pg";
import {query} from "@/lib/db";

type Product="distributions"|"collections"|"cards"|"travel"|"funding"|"vendor_payments";
// Additional condition for the new application flow. Legacy workspaces still
// have to pass the existing role, KYB, environment and programme checks.
export async function reviewAllows(id:string,product:Product,client?:Pick<Pool,"query">) {
  const run:typeof query=client?(sql,args)=>client.query(sql,args):query;
  const {rows:[company]}=await run(`SELECT b.owner_user_id,b.kyb_status FROM business_accounts b
    WHERE b.id=$1 FOR SHARE`,[id]);
  if (company?.kyb_status!=="verified") return false;
  const {rows:[application]}=await run(`SELECT applicant_id,authority_verified_at<=clock_timestamp()
    AND authority_expires_at>clock_timestamp() AND authority_evidence_id IS NOT NULL AS current
    FROM business_applications WHERE business_id=$1 FOR SHARE`,[id]);
  if (!application) return true;
  if (!application.current || company.owner_user_id!==application.applicant_id) return false;
  const result=await run("SELECT 1 FROM business_product_reviews WHERE business_id=$1 AND product=$2 AND status='approved' FOR SHARE",[id,product]);
  return result.rowCount===1;
}
