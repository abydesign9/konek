import {query} from "@/lib/db";
import {simulationAllowed} from "@/lib/security/programmes";

export type Product="business"|"personal";

// Email access and money movement have separate controls. Never expose test codes.
export function emailAccess(){
  return simulationAllowed() || (process.env.VERCEL_ENV==="production" &&
    !!process.env.RESEND_API_KEY?.trim() && !!process.env.RESEND_FROM?.trim() &&
    !/@resend\.dev/i.test(process.env.RESEND_FROM));
}

export async function hasProduct(user:string,product:Product){
  const {rows:[row]}=await query(`SELECT product FROM raviion_personal.portal_accounts WHERE user_id=$1`,[user]);
  if(row)return row.product===product;
  if(product==="personal")return true;
  // Existing business customers and team members sign in with their original credentials.
  const legacy=await query(`SELECT 1 WHERE EXISTS(SELECT 1 FROM business_accounts WHERE owner_user_id=$1)
    OR EXISTS(SELECT 1 FROM business_team_members WHERE user_id=$1 AND
      (status='active' OR (status='invited' AND invite_expires_at>now())))
    OR EXISTS(SELECT 1 FROM raviion_personal.cac_drafts WHERE owner_id=$1)`,[user]);
  return !!legacy.rowCount;
}
