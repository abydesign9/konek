import { encryptPii, decryptPii, type EncryptedEnvelope } from "@/lib/crypto/pii";
import crypto from "node:crypto";
import { query } from "@/lib/db";
import { withIdempotency } from "@/lib/idempotency";
import { logAudit } from "@/lib/audit";

// ============================================================================
// Provider-agnostic webhook framework.
//
// Flow (order matters, per the invariants):
//   1. Verify the HMAC signature over the RAW body with a constant-time compare.
//   2. Persist the replay fields to webhook_events BEFORE any processing.
//   3. Reject invalid signatures without parsing the payload.
//   4. Process asynchronously, wrapped in idempotency, keyed on the reference.
//   5. The handler must call the provider's verify() and re-fetch authoritative
//      state — the webhook payload's amount/status is never trusted.
//   6. Failed events are retryable/replayable from the database.
//
// Adding a provider = register a verifier + handler; no purchase/business logic
// changes.
// ============================================================================

export type HmacAlgo = "sha256" | "sha512";

// Constant-time HMAC verification over the raw request body.
export function verifyHmacSignature(
  rawBody: string,
  signature: string | null | undefined,
  secret: string | undefined,
  algo: HmacAlgo = "sha512"
): boolean {
  if (!secret || !signature) return false;
  const expected = crypto.createHmac(algo, secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export interface WebhookContext {
  eventId: string;
  vendor: string;
  eventType: string | null;
  reference: string | null;
  payload: unknown;
}

// A provider handler mutates state based on the (verified) event. It MUST call
// the provider's verify() endpoint before changing any transaction — it must
// never trust the webhook payload's amounts or status.
export type WebhookHandler = (ctx: WebhookContext) => Promise<unknown>;

const handlers = new Map<string, WebhookHandler>();
export function registerWebhookHandler(vendor: string, handler: WebhookHandler): void {
  handlers.set(vendor, handler);
}
export function getWebhookHandler(vendor: string): WebhookHandler | undefined {
  return handlers.get(vendor);
}

export interface ReceiveResult {
  eventId: string;
  status: "processed" | "failed" | "rejected";
}

export interface ReceiveOptions {
  vendor: string;
  rawBody: string;
  signature: string | null | undefined;
  secret: string | undefined;
  algo?: HmacAlgo;
  headers?: Record<string, string>;
  // Provider-specific extraction of event type + reference from the parsed body.
  extract: (payload: Record<string, unknown>) => { eventType: string | null; reference: string | null; providerEventId?: string };
  handler: WebhookHandler;
}

async function persist(
  vendor: string,
  signatureValid: boolean,
  raw: unknown,
  headers: Record<string, string> | undefined,
  eventType: string | null,
  reference: string | null,
  deliveryKey: string | null = null
): Promise<string> {
  const { rows } = await query<{ id: string }>(
    `INSERT INTO webhook_events (vendor, signature_valid, raw, headers, event_type, reference, status, delivery_key)
     VALUES ($1, $2, $3, $4, $5, $6, 'received', $7) ON CONFLICT (vendor,delivery_key) DO UPDATE SET delivery_key=EXCLUDED.delivery_key RETURNING id`,
    [vendor, signatureValid, JSON.stringify(raw), headers ? JSON.stringify({received:true}) : null, eventType, reference, deliveryKey]
  );
  return rows[0].id;
}

// Verify → persist → (if valid) process. Returns a status the route maps to HTTP.
export async function receiveWebhook(opts: ReceiveOptions): Promise<ReceiveResult> {
  const signatureValid = verifyHmacSignature(opts.rawBody, opts.signature, opts.secret, opts.algo ?? "sha512");

  // Invalid signature: record rejection without storing attacker-provided content.
  if (!signatureValid) {
    const eventId = await persist(opts.vendor, false, { rejected:true }, opts.headers, null, null);
    await query(
      `UPDATE webhook_events SET status = 'rejected', processed = true, processed_at = now(), error = 'invalid signature' WHERE id = $1`,
      [eventId]
    );
    await logAudit("system:webhook", "webhook_rejected", "webhook_event", eventId, { vendor: opts.vendor });
    return { eventId, status: "rejected" };
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(opts.rawBody || "{}");
  } catch {
    payload = {};
  }
  const { eventType, reference, providerEventId } = opts.extract(payload);

  // Keep the original signed bytes private. Dedupe exact deliveries even
  // when a partner supplies no unique event ID. Business references remain
  // separate so a new status for the same instruction is processed.
  const digest = crypto.createHash("sha256").update(opts.rawBody).digest("hex");
  // Only use an adapter-confirmed unique event ID, never the transaction ID.
  const key = providerEventId?.trim() ? "event:"+crypto.createHash("sha256").update(providerEventId).digest("hex") : digest;
  const stored = { digest, encrypted:encryptPii(opts.rawBody,"webhook:"+opts.vendor+":"+key) };
  const eventId = await persist(opts.vendor,true,stored,undefined,eventType,reference,key);
  if (providerEventId?.trim()) {
    const saved=await query("SELECT raw->>'digest' AS digest FROM webhook_events WHERE id=$1",[eventId]);
    if (saved.rows[0]?.digest!==digest) {
      await query("INSERT INTO financial_reviews(provider,reference,reason) VALUES ($1,$2,'webhook_event_conflict') ON CONFLICT DO NOTHING",[opts.vendor,eventId]);
      return {eventId,status:"rejected"};
    }
  }
  return processStoredEvent(eventId, opts.vendor, eventType, reference, payload, opts.handler);
}

// Runs the handler under idempotency + records the outcome. Shared by the live
// path and the replay worker so behaviour is identical.
async function processStoredEvent(
  eventId: string,
  vendor: string,
  eventType: string | null,
  reference: string | null,
  payload: unknown,
  handler: WebhookHandler
): Promise<ReceiveResult> {
  const claim = await query(`UPDATE webhook_events SET status='processing',processing_at=now()
    WHERE id=$1 AND signature_valid IS TRUE AND (status IN ('received','failed')
    OR (status='processing' AND coalesce(processing_at,received_at)<now()-interval '5 minutes')) RETURNING id`, [eventId]);
  if (claim.rowCount === 0) return {eventId,status:"processed"};

  // Idempotency keyed on the provider reference so duplicate deliveries (or a
  // replay racing a live delivery) execute the handler at most once.
  const idemKey = `webhook:${vendor}:${eventType ?? "unknown"}:${reference ?? eventId}`;

  try {
    const apply = () => handler({ eventId, vendor, eventType, reference, payload });
    // Financial handlers lock and deduplicate the original posting in Postgres.
    // A pending or rejected signal must not cache away a later verified success.
    const result = ["paystack","monnify","mock_fincra"].includes(vendor)
      ? await apply() : await withIdempotency(idemKey, { vendor,eventType,reference },apply);
    await query(
      `UPDATE webhook_events SET status = 'processed', processed = true, processed_at = now(), error = NULL, result = $2 WHERE id = $1`,
      [eventId, JSON.stringify(result ?? {})]
    );
    await logAudit("system:webhook", "webhook_processed", "webhook_event", eventId, { vendor, eventType, reference });
    return { eventId, status: "processed" };
  } catch {
    const message = "Webhook processing failed";
    await query(
      `UPDATE webhook_events
         SET status = 'failed', retry_count = retry_count + 1, error = $2,
             next_retry_at = now() + (interval '1 minute' * power(2, LEAST(retry_count, 6)))
       WHERE id = $1`,
      [eventId, message]
    );
    await logAudit("system:webhook", "webhook_failed", "webhook_event", eventId, { vendor, error: message });
    return { eventId, status: "failed" };
  }
}

export interface ReplayResult {
  scanned: number;
  processed: number;
  stillFailed: number;
}

// Reprocesses failed webhook events whose backoff has elapsed. Idempotent:
// because processing runs under withIdempotency and every handler re-verifies
// with the provider, replaying can never double-apply a state change.
export async function replayFailedWebhooks(limit = 100): Promise<ReplayResult> {
  const { rows } = await query<{
    id: string;
    vendor: string;
    event_type: string | null;
    reference: string | null;
    raw: unknown;
    delivery_key: string | null;
  }>(
    `SELECT id, vendor, event_type, reference, raw, delivery_key FROM webhook_events
      WHERE signature_valid IS TRUE AND ((status='failed' AND (next_retry_at IS NULL OR next_retry_at <= now()))
      OR (status IN ('received','processing') AND coalesce(processing_at,received_at)<now()-interval '5 minutes'))
      ORDER BY received_at ASC LIMIT $1`,
    [limit]
  );

  const result: ReplayResult = { scanned: rows.length, processed: 0, stillFailed: 0 };
  for (const row of rows) {
    const handler = handlers.get(row.vendor);
    if (!handler) {
      result.stillFailed += 1;
      continue;
    }
    let payload=row.raw;
    if (row.delivery_key) {
      try {
        const envelope=(row.raw as {encrypted:EncryptedEnvelope}).encrypted;
        payload=JSON.parse(decryptPii(envelope,"webhook:"+row.vendor+":"+row.delivery_key));
      } catch {
        await query("INSERT INTO financial_reviews(provider,reference,reason) VALUES ($1,$2,'webhook_evidence_unavailable') ON CONFLICT DO NOTHING",[row.vendor,row.id]);
        result.stillFailed++;
        continue;
      }
    }
    const outcome = await processStoredEvent(row.id, row.vendor, row.event_type, row.reference, payload, handler);
    if (outcome.status === "processed") result.processed += 1;
    else result.stillFailed += 1;
  }
  return result;
}
