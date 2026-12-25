import { checkDistribution } from "@/lib/security/capabilities";
import { financialAccess } from "@/lib/business/financialAccess";
import { requireProgramme } from "@/lib/security/programmes";
import { query, withTransaction } from "@/lib/db";
import { purchaseVtu, InsufficientBalanceError } from "@/lib/purchases/purchaseVtuService";
import { logAudit } from "@/lib/audit";
import { VendorServiceType } from "@/vendors/types";
import { notifyIfDistributionFailed } from "@/lib/business/businessAlerts";

export class BusinessNotVerifiedError extends Error {
  constructor() {
    super("Business account must be KYB-verified before running bulk batches");
    this.name = "BusinessNotVerifiedError";
  }
}

interface BulkItemInput {
  serviceType: VendorServiceType;
  network: string;
  phone: string;
  amountMinor: number;
}

export async function createBulkBatch(
  businessAccountId: string,
  uploadedBy: string,
  purpose: string,
  items: BulkItemInput[],
  campaignId?: string | null
): Promise<{ batchId: string }> {
  requireProgramme();
  const { rows: bizRows } = await query<{ kyb_status: string }>(
    `SELECT kyb_status FROM business_accounts WHERE id = $1`,
    [businessAccountId]
  );
  if (bizRows[0]?.kyb_status !== "verified") throw new BusinessNotVerifiedError();

  if (!items.length || items.length>500 || items.some(i=>!Number.isSafeInteger(i.amountMinor)||i.amountMinor<=0)) throw new Error("Invalid batch");
  const totalAmountMinor = items.reduce((sum, i) => sum + i.amountMinor, 0);

  if (!Number.isSafeInteger(totalAmountMinor)) throw new Error("Invalid batch total");
  const batchId = await withTransaction(async client=>{
    await financialAccess(businessAccountId,uploadedBy,"distribute",client);
    await checkDistribution(businessAccountId,uploadedBy,totalAmountMinor,client);
    if (campaignId && !(await client.query("SELECT 1 FROM business_campaigns WHERE id=$1 AND business_account_id=$2 FOR SHARE",[campaignId,businessAccountId])).rowCount)
      throw new Error("Unknown campaign");
  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO bulk_batches (business_account_id, purpose, total_items, total_amount_minor, currency, uploaded_by, status, campaign_id)
     VALUES ($1, $2, $3, $4, 'NGN', $5, 'validated', $6) RETURNING id`,
    [businessAccountId, purpose, items.length, totalAmountMinor, uploadedBy, campaignId ?? null]
  );
  const batchId = rows[0].id;

  for (const item of items) {
    await client.query(
      `INSERT INTO bulk_batch_items (batch_id, recipient) VALUES ($1, $2)`,
      [batchId, JSON.stringify(item)]
    );
  }

    return batchId;
  });
  await logAudit(uploadedBy, "bulk_batch_created", "bulk_batch", batchId, { businessId: businessAccountId, purpose, itemCount: items.length });
  return { batchId };
}

// Recheck the submitting member in the recorded workspace at claim and debit.
export async function processBulkBatch(batchId:string) {
  requireProgramme();
  const batch = await withTransaction(async client=>{
    const {rows} = await client.query("UPDATE bulk_batches SET status='processing' WHERE id=$1 AND status='validated' RETURNING business_account_id,uploaded_by,total_amount_minor",[batchId]);
    if (!rows[0]) throw new Error("Batch unavailable");
    const owner = await financialAccess(rows[0].business_account_id,rows[0].uploaded_by,"distribute",client);
    await checkDistribution(rows[0].business_account_id,rows[0].uploaded_by,Number(rows[0].total_amount_minor),client);
    return {...rows[0],owner};
  });
  const { rows: items } = await query<{ id: string; recipient: BulkItemInput }>(
    `SELECT id, recipient FROM bulk_batch_items WHERE batch_id = $1 AND status = 'pending'`,
    [batchId]
  );

  let delivered = 0;
  let failed = 0;
  let pending = 0;

  for (const item of items) {
    try {
      const result = await purchaseVtu({
        userId: batch.owner,
        business:{id:batch.business_account_id,actor:batch.uploaded_by},
        idempotencyKey: `bulk:${batchId}:${item.id}`,
        serviceType: item.recipient.serviceType,
        network: item.recipient.network,
        phone: item.recipient.phone,
        amountMinor: item.recipient.amountMinor,
      });

      if (result.status === "delivered") {
        await query(`UPDATE bulk_batch_items SET status = 'delivered', txn_id = $2 WHERE id = $1`, [
          item.id,
          result.txnId,
        ]);
        delivered += 1;
      } else if (result.status === "pending") {
        await query("UPDATE bulk_batch_items SET status='pending_vendor',txn_id=$2 WHERE id=$1",[item.id,result.txnId]);
        pending++;
      } else {
        await query(`UPDATE bulk_batch_items SET status = 'failed', txn_id = $2, error = 'vendor_declined' WHERE id = $1`, [
          item.id,
          result.txnId,
        ]);
        failed += 1;
      }
    } catch (err) {
      const message = err instanceof InsufficientBalanceError ? "insufficient_balance" : "processing_error";
      await query(`UPDATE bulk_batch_items SET status = 'failed', error = $2 WHERE id = $1`, [item.id, message]);
      failed += 1;
    }
  }

  await query(
    `UPDATE bulk_batches SET status = $2, completed_at = CASE WHEN $2='pending_vendor' THEN NULL ELSE now() END WHERE id = $1`,
    [batchId, pending ? "pending_vendor" : failed ? (delivered ? "partial" : "failed") : "completed"]
  );

  const { rows: purposeRows } = await query<{ purpose: string }>(`SELECT purpose FROM bulk_batches WHERE id = $1`, [batchId]);
  await notifyIfDistributionFailed(batch.business_account_id, failed, purposeRows[0]?.purpose ?? "Distribution").catch(() => {});

  return { delivered, failed, pending };
}
