import {airtimeLive,validAirtime} from "@/vendors/vtpass";
import {ExistingPayment} from "@/lib/purchases/recovery";
import {BillCheckError} from "@/lib/purchases/billCheck";
import { legacyEsimAllowed } from "@/lib/security/capabilities";
import { newOrdersAllowed, unavailable } from "@/lib/security/programmes";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { IncorrectPinError, PinLockedError, PinNotSetError, verifyPin } from "@/lib/auth/pin";
import { IdempotencyInProgressError } from "@/lib/idempotency";
import { query } from "@/lib/db";
import { usdMinorToNgnMinor } from "@/lib/fx";
import { assertKycTier, KYC_TIER, KycGateError } from "@/lib/kyc/tiers";
import { LimitExceededError } from "@/lib/limits/checkLimits";
import { InsufficientBalanceError, purchaseVtu } from "@/lib/purchases/purchaseVtuService";
import { checkRateLimit, RateLimitExceededError } from "@/lib/rateLimit";
import { NoHealthyVendorError } from "@/vendors/registry";
import { VendorServiceType } from "@/vendors/types";
import { normalizeNetwork, sanitizeRecipientExtra, validateSubscriber } from "@/lib/purchases/connectivityValidation";

const CATALOG_SERVICE_TYPES: VendorServiceType[] = ["data", "cable", "exam_pin", "gift_card", "esim", "intl_data", "router_mifi"];
const NGN_AMOUNT_SERVICE_TYPES: VendorServiceType[] = ["airtime", "electricity", "betting"];
const INTL_TOPUP_PRESETS_USD_MINOR = [500, 1000, 2000, 5000]; // $5 / $10 / $20 / $50
const SUPPORTED_TYPES = [...CATALOG_SERVICE_TYPES, ...NGN_AMOUNT_SERVICE_TYPES, "intl_topup" as const];

export async function POST(req: NextRequest) {
  const live=airtimeLive();
  if (!newOrdersAllowed()&&!live) return unavailable();
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  try {
    await checkRateLimit(`purchase:${userId}`, 10, 60 * 1000); // 10 purchase attempts per minute per user
  } catch (err) {
    if (err instanceof RateLimitExceededError) {
      return NextResponse.json({ error: "Too many purchase attempts — slow down" }, { status: 429 });
    }
    throw err;
  }

  // Local VTU, intl top-up and eSIM all require the transact tier (BVN/NIN).
  try {
    await assertKycTier(userId, KYC_TIER.TRANSACT);
  } catch (err) {
    if (err instanceof KycGateError) {
      return NextResponse.json(
        { error: err.message, code: err.code, requiredTier: err.requiredTier },
        { status: 403 }
      );
    }
    throw err;
  }

  const body = await req.json().catch(() => null);
  const { serviceType, network: rawNetwork, phone, amountMinor, planExternalId, idempotencyKey, pin, recipientExtra: rawRecipientExtra } = body ?? {};

  if(live&&(serviceType!=="airtime"||body?.provider!=="vtpass"))return unavailable();
  if(live&&(!validAirtime({serviceType,network:rawNetwork,phone,amountMinor,reference:"",currency:"NGN",planExternalId})||rawRecipientExtra!=null||planExternalId!=null))
    return NextResponse.json({error:"Select a supported network, Nigerian mobile number and whole naira amount of at least ₦100."},{status:400});
  if (serviceType==="esim" && !legacyEsimAllowed()) return unavailable();
  if (!SUPPORTED_TYPES.includes(serviceType)) {
    return NextResponse.json({ error: `serviceType must be one of ${SUPPORTED_TYPES.join(", ")}` }, { status: 400 });
  }
  const network = normalizeNetwork(rawNetwork);
  if (!network) {
    return NextResponse.json({ error: "network is required" }, { status: 400 });
  }
  const subscriberError = validateSubscriber(serviceType, network, phone);
  if (subscriberError) {
    return NextResponse.json({ error: subscriberError }, { status: 400 });
  }
  const requiresSubscriberId =
    serviceType !== "exam_pin" && serviceType !== "esim" && serviceType !== "gift_card";
  if (typeof phone !== "string" || (requiresSubscriberId && phone.trim().length < 3)) {
    return NextResponse.json({ error: "a valid phone/meter/smartcard number is required" }, { status: 400 });
  }
  if (typeof idempotencyKey !== "string" || idempotencyKey.length < 8) {
    return NextResponse.json({ error: "idempotencyKey is required" }, { status: 400 });
  }
  if (typeof pin !== "string") {
    return NextResponse.json({ error: "pin is required" }, { status: 400 });
  }

  // The actual amount charged is always resolved server-side — never taken
  // verbatim from the client — so a tampered request can't buy an
  // expensive plan for less, or misreport a USD->NGN conversion.
  let chargeAmountMinor: number;
  let recipientExtra: Record<string, unknown> | undefined = sanitizeRecipientExtra(rawRecipientExtra);

  if (CATALOG_SERVICE_TYPES.includes(serviceType)) {
    if (typeof planExternalId !== "string") {
      return NextResponse.json({ error: "planExternalId is required for this service" }, { status: 400 });
    }
    const { rows } = await query<{ price_minor: string; currency: string; network: string }>(
      `SELECT price_minor, currency, network FROM catalog_items WHERE service_type = $1 AND external_id = $2 AND active = true`,
      [serviceType, planExternalId]
    );
    if (!rows[0]) {
      return NextResponse.json({ error: "unknown or inactive plan" }, { status: 400 });
    }
    const plan = rows[0];
    if (plan.network && plan.network.toUpperCase() !== network.toUpperCase()) {
      return NextResponse.json({ error: "selected plan does not belong to the chosen network" }, { status: 400 });
    }
    const priceMinor = Number(plan.price_minor);
    if (["data","cable"].includes(serviceType) && (plan.currency!=="NGN" ||
      (body.walletMinor!==undefined && body.walletMinor!==priceMinor) ||
      rows.some(p=>p.currency!==plan.currency || p.price_minor!==plan.price_minor || p.network!==plan.network))) {
      return NextResponse.json({error:"Plan details changed. Refresh the catalogue and confirm the current price."},{status:400});
    }
    if (rows[0].currency === "USD") {
      chargeAmountMinor = await usdMinorToNgnMinor(priceMinor);
      recipientExtra = { ...recipientExtra, displayCurrency: "USD", displayAmountMinor: priceMinor };
    } else {
      chargeAmountMinor = priceMinor;
    }
  } else if (serviceType === "intl_topup") {
    if (!INTL_TOPUP_PRESETS_USD_MINOR.includes(amountMinor)) {
      return NextResponse.json(
        { error: `amountMinor (USD cents) must be one of ${INTL_TOPUP_PRESETS_USD_MINOR.join(", ")}` },
        { status: 400 }
      );
    }
    chargeAmountMinor = await usdMinorToNgnMinor(amountMinor);
    recipientExtra = { ...recipientExtra, displayCurrency: "USD", displayAmountMinor: amountMinor };
  } else {
    if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
      return NextResponse.json({ error: "amountMinor must be a positive integer" }, { status: 400 });
    }
    chargeAmountMinor = amountMinor;
  }

  try {
    await verifyPin(userId, pin);
  } catch (err) {
    if (err instanceof PinNotSetError) {
      return NextResponse.json({ error: err.message, code: "pin_not_set" }, { status: 428 });
    }
    if (err instanceof IncorrectPinError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    if (err instanceof PinLockedError) {
      return NextResponse.json(
        { error: err.message, code: "pin_locked", lockedUntil: err.until.toISOString() },
        { status: 423 }
      );
    }
    throw err;
  }

  try {
    const result = await purchaseVtu({
      userId,
      idempotencyKey,
      serviceType,
      network,
      phone:phone.trim(),
      amountMinor: chargeAmountMinor,
      planExternalId,
      recipientExtra,
      personalCheckout:true,
      repeatOf:typeof body.repeatOf==="string"?body.repeatOf:undefined,
      checkId:typeof body.checkId==="string"?body.checkId:undefined,
    });
    if (serviceType==="electricity" || serviceType==="esim") return NextResponse.json({txnId:result.txnId,status:result.status},{headers:{"Cache-Control":"private, no-store"}});
    return NextResponse.json(result,{headers:{"Cache-Control":"private, no-store"}});
  } catch (err) {
    if(err instanceof BillCheckError) return NextResponse.json({error:err.message},{status:400});
    if(err instanceof ExistingPayment) return NextResponse.json({code:"existing_payment",txnId:err.id,canRepeat:err.canRepeat},
      {status:409,headers:{"Cache-Control":"private, no-store"}});
    if (err instanceof InsufficientBalanceError) {
      return NextResponse.json({ error: err.message }, { status: 402 });
    }
    if (err instanceof NoHealthyVendorError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof LimitExceededError) {
      return NextResponse.json({ error: err.message }, { status: 429 });
    }
    if (err instanceof IdempotencyInProgressError) {
      // A retry landed while the first request with this key is still running.
      return NextResponse.json(
        { error: "This purchase is already being processed — please wait", code: "in_progress" },
        { status: 409 }
      );
    }
    throw err;
  }
}
