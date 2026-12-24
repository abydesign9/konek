import { query } from "@/lib/db";
import { getEsimProvider } from "@/vendors/esim/registry";
import { EsimActivation, EsimStatus } from "@/vendors/esim/types";
import { lpaString } from "@/vendors/esim/lpa";

export class EsimNotIssuedError extends Error {
  constructor() {
    super("eSIM not yet issued");
    this.name = "EsimNotIssuedError";
  }
}
export class EsimNotFoundError extends Error {
  constructor() {
    super("eSIM not found");
    this.name = "EsimNotFoundError";
  }
}

export interface EsimRow {
  id: string;
  user_id: string;
  txn_id: string;
  provider: string;
  plan_external_id: string | null;
  iccid: string | null;
  smdp_address: string | null;
  matching_id: string | null;
  status: EsimStatus;
  total_mb: string | null;
  used_mb: string;
  expires_at: string | null;
  usage_synced_at?: string | null;
}

interface TxnRow {
  id: string;
  user_id: string;
  status: string;
  type: string;
  token: string | null;
  vendor: string | null;
  recipient: { planExternalId?: string } | null;
}

// Ensures an esims lifecycle row exists for a delivered eSIM transaction, then
// returns it. Idempotent (unique on txn_id) so it's safe to call from any read
// path — this is how rows come to exist for both synchronously-delivered and
// recovery-settled eSIMs, without coupling the generic settlement code to eSIM.
export async function ensureEsimForTxn(txnId: string, userId: string): Promise<EsimRow> {
  const { rows: txnRows } = await query<TxnRow>(
    `SELECT id, user_id, status, type, token, vendor, recipient FROM transactions
      WHERE id = $1 AND user_id = $2 AND type = 'esim' AND recipient->>'businessAccountId' IS NULL`,
    [txnId, userId]
  );
  const txn = txnRows[0];
  if (!txn) throw new EsimNotFoundError();
  if (txn.status !== "delivered" || !txn.token) throw new EsimNotIssuedError();

  const planExternalId = txn.recipient?.planExternalId ?? null;
  const provider = txn.vendor ?? "unknown";
  const iccid = txn.token;
  const existing=await query<EsimRow>("SELECT * FROM esims WHERE txn_id=$1",[txnId]);
  if (existing.rows[0]) {
    const row=existing.rows[0];
    if (row.user_id!==userId || row.provider!==provider || row.iccid!==iccid) throw new EsimNotIssuedError();
    return row;
  }

  // Plan allowance + validity from the catalog (source of truth for what we sold).
  const { rows: planRows } = await query<{ meta: { dataMb?: number; validityDays?: number } | null }>(
    `SELECT meta FROM catalog_items WHERE service_type = 'esim' AND external_id = $1 AND vendor=$2 LIMIT 1`,
    [planExternalId,provider]
  );
  const totalMb = planRows[0]?.meta?.dataMb ?? null;
  const validityDays = planRows[0]?.meta?.validityDays ?? null;

  // Reading usage does not fetch, invent or reveal activation material.
  const smdp=null, matchingId=null;

  await query(
    `INSERT INTO esims (user_id, txn_id, provider, plan_external_id, iccid, smdp_address, matching_id, status, total_mb, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'issued',$8, CASE WHEN $9::int IS NULL THEN NULL ELSE (SELECT created_at FROM transactions WHERE id=$2) + ($9::int || ' days')::interval END)
     ON CONFLICT (txn_id) DO NOTHING`,
    [userId, txnId, provider, planExternalId, iccid, smdp, matchingId, totalMb, validityDays]
  );

  const { rows } = await query<EsimRow>(`SELECT * FROM esims WHERE txn_id = $1`, [txnId]);
  if (rows[0]?.user_id!==userId || rows[0].provider!==provider || rows[0].iccid!==iccid) throw new EsimNotIssuedError();
  return rows[0];
}

export interface EsimUsageView {
  iccid: string | null;
  status: EsimStatus;
  totalMb: number | null;
  usedMb: number;
  remainingMb: number | null;
  expiresAt: string | null;
  syncedAt: string | null;
}

// Refreshes usage from the provider and reconciles it against the sold allowance
// + expiry to derive the lifecycle status, persisting the result.
export async function refreshEsimUsage(row: EsimRow): Promise<EsimUsageView> {
  const total = row.total_mb !== null ? Number(row.total_mb) : null;
  let used = Number(row.used_mb);

  let syncedAt=row.usage_synced_at??null;
  let status=row.status;
  const terminal=["revoked","expired","depleted"];
  const provider=getEsimProvider(row.provider);
  if (!terminal.includes(status) && provider?.capabilities.supportsUsage && row.iccid) {
    try {
      const usage=await provider.getUsage(row.iccid);
      if (usage.iccid===row.iccid && Number.isSafeInteger(usage.usedMb) && usage.usedMb>=0) {
        used=Math.max(used,total===null?usage.usedMb:Math.min(total,usage.usedMb));
        status=usage.status;
        syncedAt=new Date().toISOString();
      }
    } catch {
      // Keep both the last known usage and its original timestamp.
    }
  }
  if (status!=="revoked" && row.expires_at && new Date(row.expires_at).getTime()<=Date.now()) status="expired";
  if (!terminal.includes(status) && total!==null && used>=total) status="depleted";
  if (syncedAt!==row.usage_synced_at || status!==row.status) {
    await query(`UPDATE esims SET used_mb=GREATEST(used_mb,$2),status=$3,usage_synced_at=$4,updated_at=now()
      WHERE id=$1 AND status NOT IN ('revoked','expired','depleted')
      AND (usage_synced_at IS NULL OR usage_synced_at<=$4)`,[row.id,used,status,syncedAt]);
  }
  return {iccid:row.iccid,status,totalMb:total,usedMb:used,remainingMb:total===null?null:Math.max(total-used,0),
    expiresAt:row.expires_at,syncedAt};
}

export async function getEsimUsage(txnId: string, userId: string): Promise<EsimUsageView> {
  const row = await ensureEsimForTxn(txnId, userId);
  const lab=await query("SELECT revealed_at FROM esim_lab_profiles WHERE txn_id=$1 AND provider=$2",[txnId,row.provider]);
  if(lab.rowCount && !lab.rows[0].revealed_at && row.status==="issued") {
    const total=row.total_mb===null?null:Number(row.total_mb);
    return {iccid:null,status:row.expires_at && new Date(row.expires_at).getTime()<=Date.now()?"expired":"issued",
      totalMb:total,usedMb:0,remainingMb:total,expiresAt:row.expires_at,syncedAt:null};
  }
  return refreshEsimUsage(row);
}

export async function getEsimActivation(txnId: string, userId: string): Promise<EsimActivation> {
  const row = await ensureEsimForTxn(txnId, userId);
  const provider=getEsimProvider(row.provider);
  if (!row.iccid || !provider?.capabilities.supportsActivationFetch ||
      !["issued","installed","active"].includes(row.status) ||
      (row.expires_at && new Date(row.expires_at).getTime()<=Date.now())) throw new EsimNotIssuedError();
  const activation=await provider.getActivation(row.iccid);
  if (activation.iccid!==row.iccid || !activation.smdpAddress || !activation.matchingId ||
      activation.qrPayload!==lpaString(activation.smdpAddress,activation.matchingId)) throw new EsimNotIssuedError();
  const allowed=await query(`SELECT 1 FROM esims WHERE id=$1 AND user_id=$2 AND txn_id=$3 AND provider=$4
    AND iccid=$5 AND status IN ('issued','installed','active') AND (expires_at IS NULL OR expires_at>clock_timestamp())`,
    [row.id,userId,txnId,row.provider,row.iccid]);
  if (!allowed.rowCount) throw new EsimNotIssuedError();
  return activation;
}
