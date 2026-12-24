import { openCase } from "./cases";
import { requireProgramme } from "@/lib/security/programmes";
import { query, withTransaction } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { encryptJson } from "@/lib/crypto/pii";
import { sendExternalAlert } from "@/lib/alerts/externalAlert";
import { getMethodAdapter } from "@/vendors/kyc/methodAdapters";
import { loadMethods, loadProviders, loadRequirements, selectProvider } from "./config";
import { computeTier, missingForTier } from "./tierEngine";
import { KYC_TIER, TIER_LABEL } from "./tiers";

// Global KYC orchestration. Verifies a single method through the provider routed
// for the user's country, records it in user_verifications, then RECOMPUTES the
// user's tier from the requirement matrix. Nigeria's BVN/NIN/selfie columns are
// kept in sync for back-compat but no longer drive the tier.

const aad = (userId: string) => `user_verifications:${userId}`;

export class UnknownMethodError extends Error {
  constructor(method: string) {
    super(`Unknown or inactive verification method: ${method}`);
    this.name = "UnknownMethodError";
  }
}
export class NoProviderError extends Error {
  constructor(method: string, country: string) {
    super(`No verification provider is available for ${method} in ${country}`);
    this.name = "NoProviderError";
  }
}
export class MethodVerificationFailedError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "MethodVerificationFailedError";
  }
}
export class DuplicateFaceError extends Error {
  constructor() {
    super("This face is already linked to another raviion account");
    this.name = "DuplicateFaceError";
  }
}

async function getUserCountry(userId: string): Promise<string> {
  const { rows } = await query<{ country_code: string }>(`SELECT country_code FROM users WHERE id = $1`, [userId]);
  return (rows[0]?.country_code ?? "NG").toUpperCase();
}

async function verifiedMethodsFor(userId: string): Promise<string[]> {
  const { rows } = await query<{ method: string }>(
    `SELECT method FROM user_verifications WHERE user_id = $1 AND status = 'verified'
       AND (expires_at IS NULL OR expires_at>clock_timestamp())
       AND identity_generation=(SELECT identity_generation FROM identity_access
         WHERE id=$1 AND kyc_status IN ('none','renewing','verified','pending'))`,
    [userId]
  );
  return rows.map((r) => r.method);
}

// Back-compat: keep the legacy boolean columns aligned for NG methods.
const LEGACY_COLUMN: Record<string, string> = {
  bvn: "bvn_verified",
  nin: "nin_verified",
  selfie_liveness: "liveness_verified",
};

async function checkAttempt(userId: string, run: typeof query, lock = false) {
  const result = await run(
    `SELECT identity_generation, identity_state(users) AS state, country_code FROM users
     WHERE id=$1 AND status='active' ${lock ? "FOR UPDATE" : ""}`, [userId]);
  const current = result.rows[0];
  if (!current || !["none","renewing","verified"].includes(current.state)) {
    throw new MethodVerificationFailedError("Check your verification status. Renewal or review is required.");
  }
  return current;
}

async function decline(userId:string,method:string,provider:string|null,reference:string|null) {
  await withTransaction(async client=>{
    await client.query(`UPDATE users SET kyc_status='rejected',kyc_tier=0,
      bvn_verified=false,nin_verified=false,liveness_verified=false,updated_at=now() WHERE id=$1`,[userId]);
    await client.query(`UPDATE identity_cases SET state='submitted',version=version+1,proposer=NULL,answer=NULL,question=NULL,updated_at=now()
      WHERE user_id=$1 AND kind='appeal' AND state IN ('answered','second_review')`,[userId]);
    await client.query(`INSERT INTO user_verifications(user_id,method,status,provider,vendor_ref,identity_generation)
      SELECT id,$2,'rejected',$3,$4,identity_generation FROM users WHERE id=$1
      ON CONFLICT(user_id,method) DO UPDATE SET status='rejected',provider=EXCLUDED.provider,
      vendor_ref=EXCLUDED.vendor_ref,verified_at=NULL,updated_at=now()`,[userId,method,provider,reference]);
    await client.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
      VALUES ('system','identity_declined','user',$1,$2)`,[userId,{method,provider}]);
  });
}

export interface VerifyMethodInput {
  userId: string;
  method: string;
  value?: string;
  imageRef?: string;
  documentRef?: string;
}

export interface VerifyMethodResult {
  method: string;
  status: "verified";
  tier: number;
  provider: string;
}

export async function verifyMethod(input: VerifyMethodInput): Promise<VerifyMethodResult> {
  requireProgramme();
  const { userId, method } = input;

  const methods = await loadMethods();
  const meta = methods.find((m) => m.code === method && m.active);
  if (!meta) throw new UnknownMethodError(method);

  // Server-side format guard for number lookups — never trust the client and
  // don't spend on a vendor lookup for a malformed value.
  if (meta.kind === "number_lookup" && meta.validationRegex) {
    if (!input.value || !new RegExp(meta.validationRegex).test(input.value)) {
      await logAudit(userId, "kyc_method_failed", "user", userId, { method, reason: "malformed" });
      throw new MethodVerificationFailedError(`${meta.label} format is invalid`);
    }
  }

  if (["document","address"].includes(meta.kind) && !input.documentRef && !input.imageRef) {
    throw new MethodVerificationFailedError("Provide the requested evidence.");
  }
  const attempt = await checkAttempt(userId,query);
  const country = attempt.country_code.toUpperCase();
  const providers = await loadProviders();
  const provider = selectProvider(providers, country, method);
  if (!provider) throw new NoProviderError(method, country);

  const adapter = getMethodAdapter(provider.adapterKey);
  if (!adapter || !provider.adapterKey.startsWith("mock_")) throw new NoProviderError(method, country);

  const check = await adapter.verify({
    method,
    country,
    userId,
    value: input.value,
    imageRef: input.imageRef,
    documentRef: input.documentRef,
  });

  // Audit trail for every attempt (kyc_checks), payload encrypted at rest.
  await query(
    `INSERT INTO kyc_checks (user_id, check_type, vendor, vendor_ref, result, raw_response, raw_response_encrypted)
     VALUES ($1, $2, $3, $4, $5, NULL, $6)`,
    [
      userId,
      method,
      provider.id,
      check.vendorRef,
      check.result === "pass" ? "pass" : "fail",
      JSON.stringify(encryptJson(check.raw, aad(userId))),
    ]
  );

  if (check.nameMismatch && !check.fraud && !check.duplicate) {
    await openCase(userId,"mismatch",attempt.identity_generation);
    throw new MethodVerificationFailedError("Your details need review. Check your verification status.");
  }
  if (check.duplicate) {
    const { rows } = await query<{ id: string }>(
      `INSERT INTO risk_flags (user_id, flag, detail) VALUES ($1, 'duplicate_photo', $2) RETURNING id`,
      [userId, JSON.stringify({ vendorRef: check.vendorRef, method })]
    );
    await query(`INSERT INTO fraud_queue (risk_flag_id, priority) VALUES ($1, 'high')`, [rows[0].id]);
    await logAudit(userId, "kyc_method_duplicate", "user", userId, { method, vendorRef: check.vendorRef });
    throw new DuplicateFaceError();
  }

  if (check.result !== "pass" || check.fraud) {
    await decline(userId,method,provider.id,check.vendorRef);
    await logAudit(userId, "kyc_method_failed", "user", userId, { method, vendorRef: check.vendorRef });
    // A provider fraud/mismatch verdict freezes the account for review.
    if (check.fraud) await freezeUserForFraud(userId, check.reason ?? `Provider flagged ${method} as fraudulent/mismatched`);
    throw new MethodVerificationFailedError(check.reason ?? `${meta.label} verification failed`);
  }

  // Never hold a database lock during provider I/O. Recheck the same cycle
  // under lock so a concurrent decline or renewal cannot be overwritten.
  const requirements = await loadRequirements();
  const tier = await withTransaction(async client => {
    const current = await checkAttempt(userId,client.query.bind(client),true);
    if (current.identity_generation !== attempt.identity_generation || current.country_code !== attempt.country_code) {
      throw new MethodVerificationFailedError("Your verification changed. Refresh your status.");
    }
    await client.query(
      `INSERT INTO user_verifications (user_id,method,status,provider,vendor_ref,detail_encrypted,
        verified_at,expires_at,identity_generation)
       VALUES ($1,$2,'verified',$3,$4,$5,now(),now()+interval '90 days',$6)
       ON CONFLICT (user_id,method) DO UPDATE SET status='verified',provider=EXCLUDED.provider,
        vendor_ref=EXCLUDED.vendor_ref,detail_encrypted=EXCLUDED.detail_encrypted,
        verified_at=now(),expires_at=EXCLUDED.expires_at,identity_generation=EXCLUDED.identity_generation,updated_at=now()`,
      [userId,method,provider.id,check.vendorRef,JSON.stringify(encryptJson(check.raw,aad(userId))),current.identity_generation]);
    const legacy = LEGACY_COLUMN[method];
    if (legacy) await client.query(`UPDATE users SET ${legacy} = true, updated_at=now() WHERE id=$1`,[userId]);
    const evidence = await client.query(`SELECT method FROM user_verifications WHERE user_id=$1
      AND identity_generation=$2 AND status='verified' AND (expires_at IS NULL OR expires_at>clock_timestamp())`,
      [userId,current.identity_generation]);
    const computed = computeTier(requirements,country,evidence.rows.map(row=>row.method));
    await client.query(`UPDATE users SET kyc_tier = GREATEST(kyc_tier, $2),
      kyc_status=CASE WHEN $2>=1 THEN 'verified' ELSE kyc_status END,
      identity_valid_until=LEAST(identity_valid_until,now()+interval '90 days'),updated_at=now() WHERE id=$1`,
      [userId,computed]);
    return computed;
  });
  await logAudit(userId, "kyc_method_verified", "user", userId, { method, provider: provider.id, tier });
  return { method, status: "verified", tier, provider: provider.id };
}

// What the customer sees: their country, verified methods, current tier, and —
// per target tier — which method groups (with labels) are still missing and
// which provider/method options they can use. Drives the country-aware UI.
// Apply an async provider decision delivered by webhook (Sumsub, Smile ID,
// Onfido... complete verification out-of-band). Records the per-method status
// and recomputes the tier. A real integration re-fetches the decision from the
// provider by reference before calling this; the webhook body is only a trigger.
// A provider flagged the identity as fraudulent or mismatched. Freeze the
// account (suspend + revoke sessions so no money can move), raise a high-priority
// risk flag + fraud-queue item, and alert admin. Reversible from Admin > Customers.
export async function freezeUserForFraud(userId: string, reason: string): Promise<void> {
  await query(`UPDATE users SET status = 'suspended', updated_at = now() WHERE id = $1 AND status = 'active'`, [userId]);
  await query(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
  const { rows } = await query<{ id: string }>(
    `INSERT INTO risk_flags (user_id, flag, detail) VALUES ($1, 'kyc_fraud', $2) RETURNING id`,
    [userId, JSON.stringify({ reason })]
  );
  await query(`INSERT INTO fraud_queue (risk_flag_id, priority) VALUES ($1, 'high')`, [rows[0].id]);
  await logAudit(userId, "kyc_fraud_freeze", "user", userId, { reason });
  await sendExternalAlert("fraud_score_high", `KYC fraud/mismatch — account ${userId} frozen: ${reason}`, { userId });
}

export class UnverifiedKycIntegrationError extends Error {
  constructor() {
    super("Identity grants require independent provider confirmation.");
    this.name = "UnverifiedKycIntegrationError";
  }
}

export async function applyKycWebhookResult(input: {
  userId: string;
  method: string;
  decision: "verified" | "rejected";
  provider?: string;
  vendorRef?: string;
  fraud?: boolean;
}): Promise<{ tier: number }> {
  // Callback data cannot grant trust without an authoritative lookup.
  if (input.decision !== "rejected") throw new UnverifiedKycIntegrationError();
  const methods = await loadMethods();
  if (!methods.some(m=>m.code===input.method)) throw new UnknownMethodError(input.method);
  await decline(input.userId,input.method,input.provider ?? null,input.vendorRef ?? null);
  if (input.fraud) await freezeUserForFraud(input.userId,"Provider flagged identity for review");
  return {tier:0};
}

export interface KycOverview {
  country: string;
  tier: number;
  tierLabel: string;
  verifiedMethods: string[];
  requirements: {
    tier: number;
    label: string;
    satisfied: boolean;
    missingGroups: { methods: { code: string; label: string; kind: string }[] }[];
  }[];
}

export async function getKycOverview(userId: string): Promise<KycOverview> {
  const [country, verified, requirements, methods] = await Promise.all([
    getUserCountry(userId),
    verifiedMethodsFor(userId),
    loadRequirements(),
    loadMethods(),
  ]);
  const tier = computeTier(requirements, country, verified);
  const methodMeta = (code: string) => {
    const m = methods.find((x) => x.code === code);
    return { code, label: m?.label ?? code, kind: m?.kind ?? "document" };
  };

  const relevant = requirements
    .filter((r) => (r.countryCode?.toUpperCase() ?? null) === country || r.countryCode === null)
    .map((r) => r.tier);
  const tiers = [...new Set(relevant)].sort((a, b) => a - b);

  const requirementViews = tiers.map((t) => {
    const missing = missingForTier(requirements, country, verified, t)
      // only the groups introduced at exactly this tier vs lower — dedupe by showing per-tier
      .map((group) => ({ methods: group.map(methodMeta) }));
    return {
      tier: t,
      label: TIER_LABEL[t] ?? `Tier ${t}`,
      satisfied: tier >= t,
      missingGroups: tier >= t ? [] : missing,
    };
  });

  return {
    country,
    tier,
    tierLabel: TIER_LABEL[tier] ?? `Tier ${tier}`,
    verifiedMethods: verified,
    requirements: requirementViews,
  };
}

export { KYC_TIER };
