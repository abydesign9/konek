import {airtimeLive,requestId,validAirtime} from "@/vendors/vtpass";
import {guardPersonalOrder} from "./recovery";
import {consumeCheck} from "./billCheck";
import { checkDistribution, legacyEsimAllowed } from "@/lib/security/capabilities";
import { financialAccess } from "@/lib/business/financialAccess";
import { requireProgramme } from "@/lib/security/programmes";
import { query, withTransaction } from "@/lib/db";
import { withIdempotency } from "@/lib/idempotency";
import { postJournal } from "@/lib/ledger/postJournal";
import { getBusinessWalletAccount, getPlatformAccount, getUserWalletAccount } from "@/lib/ledger/accounts";
import { getBalance } from "@/lib/ledger/balance";
import {
  InsufficientBalanceError,
  isWalletInsufficientError,
  releaseReservation,
  settleReservation,
} from "@/lib/ledger/reservations";
import { checkVelocityLimits } from "@/lib/limits/checkLimits";

// Re-exported so existing importers keep working; the class now lives with the
// reservation ledger logic that raises it.
export { InsufficientBalanceError } from "@/lib/ledger/reservations";
import { awardPurchaseCoins, awardReferralBonusIfEligible } from "@/lib/rewards/awardCoins";
import { recordSpend as recordPromoSpend } from "@/lib/promotions/promotionsService";
import { logAudit } from "@/lib/audit";
import { sendNotification } from "@/lib/notifications/send";
import { sendExternalAlert } from "@/lib/alerts/externalAlert";
import { recordCommissionIfAgent } from "@/lib/agents/agentService";
import { recordAffiliateCommission } from "@/lib/agents/agentProgram";
import { updateStreak } from "@/lib/gamification/streaks";
import { computeAndUpdateLevel } from "@/lib/gamification/levels";
import { checkMissions } from "@/lib/gamification/missions";
import { updateSquadGoalProgress } from "@/lib/gamification/squads";
import { grantMinutesBundle } from "@/lib/voice/voiceService";
import { selectVendor } from "@/vendors/registry";
import { VendorServiceType } from "@/vendors/types";

const CURRENCY = "NGN";

export interface PurchaseInput {
  userId: string;
  business?: { id:string; actor:string };
  idempotencyKey: string;
  personalCheckout?:boolean;
  repeatOf?:string;
  checkId?:string;
  serviceType: VendorServiceType;
  network: string;
  phone: string;
  amountMinor: number; // always NGN — the currency actually settled
  planExternalId?: string;
  recipientExtra?: Record<string, unknown>; // e.g. { displayCurrency: 'USD', displayAmountMinor, meterNo, smartcardNo }
}

export async function purchaseVtu(input: PurchaseInput) {
  const live=airtimeLive()&&input.personalCheckout&&!input.business&&input.serviceType==="airtime";
  if(!live)requireProgramme();
  else if(!validAirtime({...input,reference:"",currency:"NGN"}))throw Error("Invalid airtime request");
  // Legacy VTU identifiers do not bind a catalog product, supplier and audience.
  if (input.serviceType==="esim" && !legacyEsimAllowed()) throw new Error("Use the controlled eSIM marketplace");
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new Error("Invalid amount");
  return withIdempotency(
    `purchase:${input.userId}:${input.idempotencyKey}`,
    { ...input },
    async () => {
      await checkVelocityLimits(input.userId, input.amountMinor, CURRENCY);

      const walletAccountId = input.business ? await getBusinessWalletAccount(input.business.id,CURRENCY) : await getUserWalletAccount(input.userId, CURRENCY);
      const reserveAccountId = await getPlatformAccount(CURRENCY, "reserve");

      // Cheap pre-check for the common insufficient case, so we don't create a
      // transaction row for it. The authoritative guard against a concurrent
      // double-spend is the DB reservation below (wallet_nonneg trigger).
      const balance = await getBalance(walletAccountId);
      if (balance < input.amountMinor) {
        throw new InsufficientBalanceError();
      }

      const adapter = await selectVendor(input.serviceType);
      const txnId = await withTransaction(async client=>{
        if (input.business && await financialAccess(input.business.id,input.business.actor,"distribute",client) !== input.userId)
          throw new Error("Workspace owner mismatch");
        if (input.business) await checkDistribution(input.business.id,input.business.actor,input.amountMinor,client);
        if(!input.business && input.personalCheckout && ["electricity","cable","airtime","data"].includes(input.serviceType))
          await guardPersonalOrder(client,input.userId,input.serviceType,input.phone,input.amountMinor,input.repeatOf);
        if(live){
          await checkVelocityLimits(input.userId,input.amountMinor,CURRENCY);
          const account=await client.query("SELECT 1 FROM users u WHERE id=$1 AND status='active' AND identity_tier(u)>=1 FOR UPDATE",[input.userId]);
          if(!account.rowCount)throw Error("Verification required");
        }
        const txnResult = await client.query<{ id: string }>(
          `INSERT INTO transactions (user_id, idempotency_key, type, status, currency, amount_minor, recipient)
           VALUES ($1, $2, $3, 'initiated', $4, $5, $6)
           RETURNING id`,
          [
            input.userId,
            input.idempotencyKey,
            input.serviceType,
            CURRENCY,
            input.amountMinor,
            JSON.stringify({
              phone: input.phone,
              network: input.network,
              planExternalId: input.planExternalId,
              ...input.recipientExtra,
              businessAccountId: input.business?.id,
            }),
          ]
        );
        const txnId = txnResult.rows[0].id;
  
        if(input.serviceType==="electricity" || input.serviceType==="cable") {
          await consumeCheck(client,input.userId,adapter.id,input.checkId,txnId,{
            serviceType:input.serviceType,phone:input.phone,network:input.network,amountMinor:input.amountMinor,
            planExternalId:input.planExternalId,meterType:input.recipientExtra?.meterType as string|undefined});
        }
        const reserved = await postJournal({
          txnId, journalType:"reservation", description:"Reservation for "+input.serviceType,
          entries:[{accountId:walletAccountId,amountMinor:-input.amountMinor,currency:CURRENCY},
            {accountId:reserveAccountId,amountMinor:input.amountMinor,currency:CURRENCY}],
        },client);
        const reservationJournalId = reserved.journalId;
        await client.query(
          `INSERT INTO reservations (txn_id, user_id, wallet_account_id, reserve_account_id, amount_minor, currency, reservation_journal_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [txnId, input.userId, walletAccountId, reserveAccountId, input.amountMinor, CURRENCY, reservationJournalId]
        );
  
  
  
        await client.query(
          `UPDATE transactions SET vendor = $2, vendor_ref=$3, status = 'pending_vendor', updated_at = now() WHERE id = $1`,
          [txnId, adapter.id,live?requestId(txnId):null]
        );
        await client.query(
          `INSERT INTO transaction_events (txn_id, from_status, to_status, detail) VALUES ($1, 'initiated', 'pending_vendor', $2)`,
          [txnId, JSON.stringify({ vendor: adapter.id })]
        );
  
        return txnId;
      }).catch(err=>{
        if (isWalletInsufficientError(err)) throw new InsufficientBalanceError();
        throw err;
      });

      const result = await adapter.purchase({
        reference: txnId,
        serviceType: input.serviceType,
        network: input.network,
        phone: input.phone,
        planExternalId: input.planExternalId,
        amountMinor: input.amountMinor,
        currency: CURRENCY,
      }).catch(()=>null);
      if (!result || !result.vendorRef || !["failed","pending","delivered"].includes(result.status)) {
        await query("INSERT INTO financial_reviews(provider,reference,reason) VALUES ($1,$2,'purchase_unknown') ON CONFLICT DO NOTHING",[adapter.id,txnId]);
        return {txnId,status:"pending" as const};
      }

      if (result.status === "failed") {
        // RELEASE: vendor declined outright — refund the reservation.
        await releaseReservation(txnId, {
          reason: "vendor_declined",
          vendorRef: result.vendorRef,
          raw: result.raw ?? {},
        });
        await logAudit(input.userId, "purchase_failed", "transaction", txnId, {
          serviceType: input.serviceType,
          vendor: adapter.id,
        });
        await sendExternalAlert("transaction_failed", `${input.serviceType} purchase declined by ${adapter.id}`, {
          txnId,
          vendor: adapter.id,
          amountMinor: input.amountMinor,
        });
        return { txnId, status: "failed" as const };
      }

      if (result.status === "pending" || (input.serviceType==="electricity" &&
          input.recipientExtra?.meterType==="prepaid" && !result.token?.trim())) {
        // Async vendor: delivery is NOT yet confirmed. Do NOT release — the
        // vendor may still deliver, and refunding now risks paying for goods the
        // user also received. Keep the funds reserved and the transaction in
        // pending_vendor; persist the vendor ref so the reservation recovery
        // worker (cron) can verify() and settle-or-release once the outcome is
        // known. Settling early would be just as wrong as releasing early.
        await query(
          `UPDATE transactions SET vendor_ref = $2, vendor_response = $3, updated_at = now() WHERE id = $1`,
          [txnId, result.vendorRef, JSON.stringify(result.raw ?? {})]
        );
        await logAudit(input.userId, "purchase_pending", "transaction", txnId, {
          serviceType: input.serviceType,
          vendor: adapter.id,
          vendorRef: result.vendorRef,
        });
        return { txnId, status: "pending" as const, vendorRef: result.vendorRef };
      }

      // SETTLE: reserve -> vendor float, mark delivered. Idempotent (guarded
      // claim), so the recovery worker settling the same reservation is a no-op.
      await settleReservation(txnId, {
        vendorRef: result.vendorRef,
        token: result.token,
        raw: result.raw ?? {},
      });
      await logAudit(input.userId, "purchase_delivered", "transaction", txnId, {
        serviceType: input.serviceType,
        vendor: adapter.id,
        amountMinor: input.amountMinor,
      });

      if (input.business) return {txnId,status:"delivered" as const,token:result.token};

      // Post-delivery side effects are best-effort. The purchase is already
      // delivered and debited; a failure in rewards/gamification/notifications
      // must never bubble out of the idempotency wrapper, because that would
      // delete the key and a same-key retry would re-INSERT the transaction and
      // hit UNIQUE(user_id, idempotency_key) — permanently wedging a completed
      // purchase. So they are isolated and, on failure, alerted for follow-up.
      try {
        await awardPurchaseCoins(input.userId, txnId, input.amountMinor);
        await recordPromoSpend(input.userId, input.amountMinor, CURRENCY, input.serviceType);
        await awardReferralBonusIfEligible(input.userId);
        await recordCommissionIfAgent(input.userId, txnId, input.amountMinor, CURRENCY);
        await recordAffiliateCommission(input.userId, txnId, input.amountMinor, CURRENCY);
        await updateStreak(input.userId);
        await computeAndUpdateLevel(input.userId);
        await checkMissions(input.userId, input.serviceType);
        await updateSquadGoalProgress(input.userId);
        if (CURRENCY === "NGN" && input.amountMinor >= 200000) {
          await grantMinutesBundle(input.userId, 5, "topup_reward");
        }
        await sendNotification(
          input.userId,
          "push",
          "txn_receipt",
          "Purchase successful",
          `${input.serviceType.replace("_", " ")} for ₦${(input.amountMinor / 100).toLocaleString()} was delivered.`
        );
      } catch (sideEffectErr) {
        await sendExternalAlert(
          "side_effect_failed",
          `post-delivery hooks failed for txn ${txnId}`,
          { txnId, error: sideEffectErr instanceof Error ? sideEffectErr.message : String(sideEffectErr) }
        ).catch(() => {});
      }

      return { txnId, status: "delivered" as const, token: result.token };
    }
  );
}
