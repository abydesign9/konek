import { withTransaction } from "@/lib/db";
import {encryptPii} from "@/lib/crypto/pii";
import {parseApplication,InvalidApplication} from "./application";


export class AlreadyHasBusinessError extends Error {
  constructor() {
    super("This account already has a business application");
    this.name = "AlreadyHasBusinessError";
  }
}

export async function applyAsBusiness(owner:string,body:unknown) {
  // Applications create pending workspaces only. Product access requires separate checks.
  if(body&&typeof body==="object"&&"registered" in body&&body.registered===false){
    const brand="brand" in body?body.brand:"";
    if(process.env.BUSINESS_BOOKS!=="true"||typeof brand!=="string"||brand.trim().length<2||brand.length>80||/[\x00-\x1f]/.test(brand))
      throw new InvalidApplication("Enter your trading name. Management access must be enabled.");
    return withTransaction(async client=>{
      const {rows:[person]}=await client.query("SELECT full_name FROM users WHERE id=$1 AND status='active' AND identity_tier(users)>=1 AND kyc_status='verified' FOR UPDATE",[owner]);
      if(!person?.full_name?.trim())throw new InvalidApplication("Verify your personal identity before opening a workspace.");
      if((await client.query("SELECT 1 FROM business_accounts WHERE owner_user_id=$1",[owner])).rowCount)throw new AlreadyHasBusinessError();
      const {rows:[{id}]}=await client.query(`INSERT INTO business_accounts(owner_user_id,legal_name,business_type,brand_name,management_only)
        VALUES($1,$2,'sme',$3,true) RETURNING id`,[owner,person.full_name,brand.trim()]);
      await client.query("INSERT INTO audit_log(actor,action,entity,entity_id) VALUES($1,'management_workspace','business_account',$2)",[owner,id]);
      return {businessAccountId:id};
    });
  }
  const app=parseApplication(body);
  return withTransaction(async client=>{
    const active=await client.query("SELECT 1 FROM users WHERE id=$1 AND status='active' AND identity_tier(users)>=1 AND kyc_status='verified' FOR UPDATE",[owner]);
    if (!active.rowCount) throw new InvalidApplication("Verify your personal account before registering a business.");
    if ((await client.query("SELECT 1 FROM business_accounts WHERE owner_user_id=$1",[owner])).rowCount)
      throw new AlreadyHasBusinessError();
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",["NG:"+app.regNumber]);
    const existing=await client.query("SELECT 1 FROM business_accounts WHERE reg_country='NG' AND upper(replace(reg_number,' ',''))=$1 AND kyb_status<>'rejected'",[app.regNumber]);
    if(existing.rowCount||(await client.query("SELECT 1 FROM assisted.upgrades WHERE registration_number=$1",[app.regNumber])).rowCount)throw new InvalidApplication("We couldn't accept these registration details. Contact support for help.");
    const {rows:[{id}]}=await client.query(`INSERT INTO business_accounts(owner_user_id,legal_name,reg_number,business_type,reg_country,kyb_status,brand_name)
      VALUES ($1,$2,$3,$4,$5,'pending',$6) RETURNING id`,[owner,app.legalName,app.regNumber,app.businessType,app.jurisdiction,app.brand]);
    const envelope=encryptPii(JSON.stringify(app.details),"business-application:"+id+":"+owner);
    await client.query(`INSERT INTO business_applications(business_id,applicant_id,details_envelope,consent_version)
      VALUES ($1,$2,$3,'business-review-v1')`,[id,owner,envelope]);
    for (const product of app.products)
      await client.query("INSERT INTO business_product_reviews(business_id,product) VALUES ($1,$2)",[id,product]);
    await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'business_apply','business_account',$2,$3)",
      [owner,id,{products:app.products,consentVersion:"business-review-v1"}]);
    await client.query("DELETE FROM raviion_personal.cac_drafts WHERE owner_id=$1",[owner]);
    return {businessAccountId:id};
  });
}

export class AuthorityPending extends Error {}
export async function approveBusiness(businessAccountId:string,adminActor:string) {
  return setBusinessKybStatus(businessAccountId,"verified",adminActor);
}

const KYB_STATUSES = ["pending", "verified", "suspended", "rejected"] as const;
export type KybStatus = (typeof KYB_STATUSES)[number];

export function isKybStatus(v: unknown): v is KybStatus {
  return typeof v === "string" && (KYB_STATUSES as readonly string[]).includes(v);
}

// Moderate a business account's KYB status (suspend / reject / reinstate). The
// business's own gating reads kyb_status, so this immediately restricts a
// suspended/rejected business from business-only features.
export async function setBusinessKybStatus(
  businessAccountId: string,
  status: KybStatus,
  adminActor: string
): Promise<boolean> {
  return withTransaction(async client=>{
    const {rows:[company]}=await client.query("SELECT owner_user_id,management_only FROM business_accounts WHERE id=$1 FOR UPDATE",[businessAccountId]);
    if (!company) return false;
    if (status==="verified") {
      if(company.management_only)throw new AuthorityPending();
      const {rows:[proof]}=await client.query(`SELECT applicant_id,
        authority_verified_at<=now() AND authority_expires_at>now() AND authority_evidence_id IS NOT NULL AS verified
        FROM business_applications WHERE business_id=$1 FOR SHARE`,[businessAccountId]);
      if (proof && (!proof.verified || proof.applicant_id!==company.owner_user_id)) throw new AuthorityPending();
    }
    await client.query("UPDATE business_accounts SET kyb_status=$2 WHERE id=$1",[businessAccountId,status]);
    await client.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'business_kyb_status_changed','business_account',$2,$3)",
      [adminActor,businessAccountId,{status}]);
    return true;
  });
}
