import {runAutomaticInvoices} from "@/lib/books/automatic";
import {invoiceReminders} from "@/lib/books/collection";
import {notices,settleFixturePayroll} from "@/lib/commerce/service";
import {remindSponsors} from "@/lib/education/evidence";
import {recoverCards} from "@/lib/cards/lifecycle";
import {runCloses} from "@/lib/money/lab";
import { recoverTransfers } from "@/lib/money/transfers";
import { recoverReceipts } from "@/lib/money/service";
import { recoverNgnFunding } from "@/lib/wallet/ngn";
import {query} from "@/lib/db";
import {simulationAllowed} from "@/lib/security/programmes";
import { reconcileCancellations } from "@/lib/esim/service";
import { dispatchRecoveryNotice } from "@/lib/auth/recovery";
import { NextRequest, NextResponse } from "next/server";
import { refreshVendorHealth } from "@/vendors/registry";
import { dispatchDueCampaigns } from "@/lib/notifications/campaigns";
import { dispatchDueRecurringTopups } from "@/lib/recurring/recurringTopups";
import { dispatchDueRecurringDistributions } from "@/lib/recurring/recurringDistributions";
import { recoverSupplierOrders } from "@/lib/marketplace/purchase";
import { dispatchAdjustmentNotices } from "@/lib/payout/notices";
import { reconcileAdjustments } from "@/lib/payout/adjustments";
import { recoverPayouts } from "@/lib/payout/instructions";
import { recoverStaleReservations } from "@/lib/ledger/reservationRecovery";
import { runCatalogSyncIfDue } from "@/lib/catalog/catalogSync";
import { replayFailedWebhooks } from "@/lib/webhooks/webhookFramework";
import { getCatalogAdapters } from "@/vendors/registry";
import "@/lib/webhooks/registerHandlers"; // side-effect: register webhook handlers for replay

// The one worker this app has: a single endpoint a scheduler calls on an
// interval (Vercel Cron in prod — see vercel.json; scripts/cron_dev.mjs
// polls it locally). Everything "scheduled" or "recurring" in this app
// (vendor health, notification campaigns, recurring intl top-up, and bulk
// distributions) is real config sitting in Postgres with nothing to make
// it fire on its own; this route is that trigger. Same auth convention as
// /api/admin/catalog-sync.
async function runTick() {
  await dispatchRecoveryNotice().catch(()=>false);
  if(simulationAllowed()) await query("DELETE FROM bill_checks WHERE txn_id IS NULL AND valid_until<now()").catch(()=>null);
  const cancellations=await reconcileCancellations().catch(()=>null);
  const supplierOrdersChecked = await recoverSupplierOrders();
  await recoverNgnFunding();
  await recoverTransfers();
  await recoverReceipts();
  await runCloses();
  await recoverCards();
  await remindSponsors();
  const automaticInvoices=await runAutomaticInvoices().catch(()=>{console.error("Automatic invoice run failed");return null;});
  await invoiceReminders().catch(()=>console.error("Books reminder run failed"));
  await notices();await settleFixturePayroll();
  const payoutsChecked = await recoverPayouts();
  const adjustmentsChecked = await reconcileAdjustments();
  const adjustmentNotices = await dispatchAdjustmentNotices().catch(() => ({ unavailable: true }));
  await refreshVendorHealth();
  const reservationRecovery = await recoverStaleReservations();
  const webhookReplay = await replayFailedWebhooks();
  const catalogSync = await runCatalogSyncIfDue(getCatalogAdapters());
  const { dispatched: campaignsDispatched } = await dispatchDueCampaigns();
  const { dispatched: recurringTopupsDispatched } = await dispatchDueRecurringTopups();
  const { dispatched: recurringDistributionsDispatched } = await dispatchDueRecurringDistributions();
  return {
    cancellations,
    reservationRecovery,
    payoutsChecked,
    adjustmentsChecked,
    adjustmentNotices,
    supplierOrdersChecked,
    webhookReplay,
    catalogSync: { ran: catalogSync.ran, results: catalogSync.results },
    automaticInvoices,
    campaignsDispatched,
    recurringTopupsDispatched,
    recurringDistributionsDispatched,
  };
}

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-cron-secret");
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await runTick();
  return NextResponse.json({ ok: true, ...result, ranAt: new Date().toISOString() });
}

// Vercel Cron invokes GET with an Authorization: Bearer <CRON_SECRET>
// header (its own convention, distinct from the x-cron-secret header used
// by manual/dev POST calls) — support both so the same route works from
// vercel.json without a wrapper.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await runTick();
  return NextResponse.json({ ok: true, ...result, ranAt: new Date().toISOString() });
}
