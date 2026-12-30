import {NextRequest} from "next/server";
import { randomUUID } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { query } from "@/lib/db";
import { getUserWalletAccount, getPlatformAccount } from "@/lib/ledger/accounts";
import { postJournal } from "@/lib/ledger/postJournal";
import { getBalance } from "@/lib/ledger/balance";
import { GET as support } from "@/app/api/support/route";
import { dispatchDueRecurringDistributions } from "@/lib/recurring/recurringDistributions";
import { dispatchDueRecurringTopups } from "@/lib/recurring/recurringTopups";
import { getAdapterById } from "@/vendors/registry";
import { getMethodAdapter } from "@/vendors/kyc/methodAdapters";
import { getEsimProvider } from "@/vendors/esim/registry";
import { ngnAccountAdapter } from "@/vendors/ngnAccount";
import { paymentGateway } from "@/lib/payments";
import { applyKycWebhookResult, UnverifiedKycIntegrationError } from "@/lib/kyc/verificationService";
import { mockSudoAdapter } from "@/vendors/cards/mockSudo";
import { mockFincraAdapter } from "@/vendors/dollarAccount/mockFincra";
import { getPayoutProvider } from "@/lib/payout/provider";
import { newOrdersAllowed } from "./programmes";

const userId = randomUUID();
vi.mock("@/lib/auth/session", () => ({ businessRequest:async()=>false, getSessionUserId: async () => userId }));

// Invoke the actual route exports directly, without edge middleware or HTTP.
// A denied handler must return before it reads even the request body.
const routes = {
  "admin/operations": () => import("@/app/api/admin/operations/route"),
  "business/commerce": () => import("@/app/api/business/commerce/route"),
  "pay-invoice": () => import("@/app/api/pay-invoice/route"),
  "v1/business/invoices": () => import("@/app/api/v1/business/invoices/route"),
  "education": () => import("@/app/api/education/route"),
  "cards/service": () => import("@/app/api/cards/service/route"),
  "business/cards/service": () => import("@/app/api/business/cards/service/route"),
  "money": () => import("@/app/api/money/route"),
  "admin/supplier-cases": () => import("@/app/api/admin/supplier-cases/route"),
  "esim/[txnId]/service": () => import("@/app/api/esim/[txnId]/service/route"),
  "purchases/favourites": () => import("@/app/api/purchases/favourites/route"),
  "kyc/cases": () => import("@/app/api/kyc/cases/route"),
  "admin/kyc/cases": () => import("@/app/api/admin/kyc/cases/route"),
  "kyc/renew": () => import("@/app/api/kyc/renew/route"),
  "kyc/documents": () => import("@/app/api/kyc/documents/route"),
  "kyc/submit": () => import("@/app/api/kyc/submit/route"),
  "admin/kyc/[id]/approve": () => import("@/app/api/admin/kyc/[id]/approve/route"),
  "admin/agents/[id]/pay-commissions": () => import("@/app/api/admin/agents/[id]/pay-commissions/route"),
  "bank-accounts": () => import("@/app/api/bank-accounts/route"),

  "business/bulk-batches": () => import("@/app/api/business/bulk-batches/route"),
  "business/cards": () => import("@/app/api/business/cards/route"),
  "business/cards/[id]/reveal": () => import("@/app/api/business/cards/[id]/reveal/route"),
  "business/corporate-travel": () => import("@/app/api/business/corporate-travel/route"),
  "business/fund": () => import("@/app/api/business/fund/route"),
  "business/recurring-distributions": () => import("@/app/api/business/recurring-distributions/route"),
  "business/vendors": () => import("@/app/api/business/vendors/route"),
  "business/vendors/transfers": () => import("@/app/api/business/vendors/transfers/route"),
  "business/virtual-accounts": () => import("@/app/api/business/virtual-accounts/route"),
  "cards/[id]/authorize": () => import("@/app/api/cards/[id]/authorize/route"),
  "cards/[id]/reveal": () => import("@/app/api/cards/[id]/reveal/route"),
  "cards/issue": () => import("@/app/api/cards/issue/route"),
  "cards/transactions/[id]/complete-3ds": () => import("@/app/api/cards/transactions/[id]/complete-3ds/route"),
  "dollar-account/convert": () => import("@/app/api/dollar-account/convert/route"),
  "dollar-account/create": () => import("@/app/api/dollar-account/create/route"),
  "kyc/identity": () => import("@/app/api/kyc/identity/route"),
  "kyc/liveness": () => import("@/app/api/kyc/liveness/route"),
  "kyc/verify": () => import("@/app/api/kyc/verify/route"),
  "marketplace/purchase": () => import("@/app/api/marketplace/purchase/route"),
  "purchases": () => import("@/app/api/purchases/route"),
  "recurring/topups": () => import("@/app/api/recurring/topups/route"),
  "rewards/spin": () => import("@/app/api/rewards/spin/route"),
  "v1/business/distributions": () => import("@/app/api/v1/business/distributions/route"),
  "verify/meter": () => import("@/app/api/verify/meter/route"),
  "virtual-account/naira": () => import("@/app/api/virtual-account/naira/route"),
  "wallet/fund": () => import("@/app/api/wallet/fund/route"),
  "white-label/purchases": () => import("@/app/api/white-label/purchases/route"),
  "withdrawals": () => import("@/app/api/withdrawals/route"),
  "payments/mock/complete": () => import("@/app/api/payments/mock/complete/route"),
  "dollar-account/mock-inflow": () => import("@/app/api/dollar-account/mock-inflow/route"),
  "virtual-account/naira/mock-inflow": () => import("@/app/api/virtual-account/naira/mock-inflow/route"),
  "webhooks/dollar-account": () => import("@/app/api/webhooks/dollar-account/route"),
};
const mockOnly = new Set(['payments/mock/complete', 'dollar-account/mock-inflow', 'virtual-account/naira/mock-inflow', 'webhooks/dollar-account']);

describe.skipIf(!process.env.DATABASE_URL)("isolated product release gates", () => {
  let wallet: string;
  beforeAll(async () => {
    await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES ($1,$2,'Fixture',5,'verified',$3)",
      [userId,userId+"@example.invalid",userId.slice(0,8)]);
    wallet = await getUserWalletAccount(userId,"NGN");
    const gateway = await getPlatformAccount("NGN","gateway");
    await postJournal({ description:"Fixture",journalType:"funding",entries:[
      {accountId:gateway,amountMinor:-50000,currency:"NGN"},{accountId:wallet,amountMinor:50000,currency:"NGN"}] });
  });
  afterEach(() => { vi.unstubAllEnvs(); });
  it.each(["missing credentials","disabled provider","revoked programme","production override"])("%s",async mode => {
    vi.stubEnv("NODE_ENV","production");
    if (mode === "disabled provider") vi.stubEnv("KONEK_PROVIDER_DISABLED","true");
    if (mode === "revoked programme") vi.stubEnv("KONEK_PROGRAMME_REVOKED","true");
    if (mode === "production override") vi.stubEnv("ENABLE_MOCKS","true");
    const before = (await query("SELECT count(*) FROM journals")).rows[0];
    // Nonfinancial registration remains scoped to the applicant even with payments off.
    const {POST:apply}=await import("@/app/api/business/apply/route");
    expect((await apply(new NextRequest("https://fixture.invalid/api/business/apply",{method:"POST"}))).status).toBe(403);
    for (const [name,load] of Object.entries(routes)) {
      const handler = (await load()).POST as unknown as (request: Request, context: object) => Promise<Response>;
      expect((await handler(new Request("https://fixture.invalid/api/"+name,{method:"POST"}), {params:Promise.resolve({id:userId})})).status,name).toBe(mockOnly.has(name) ? 404 : 503);
    }
    expect(await dispatchDueRecurringTopups()).toEqual({dispatched:0});
    expect(await dispatchDueRecurringDistributions()).toEqual({dispatched:0});
    expect((await support()).status).toBe(200);
    expect(await getBalance(wallet)).toBe(50000);
    expect((await query("SELECT count(*) FROM journals")).rows[0]).toEqual(before);
  });
  it("refuses direct simulators, fallback receipts and synthetic approval",async()=>{
    vi.stubEnv("NODE_ENV","production");
    vi.stubEnv("ENABLE_MOCKS","true");
    vi.stubEnv("KYC_WEBHOOK_VERIFIED_INTEGRATION","true");
    expect(getAdapterById("mock_vtu")).toBeUndefined();
    expect(getEsimProvider("mock_vtu")).toBeUndefined();
    expect(getMethodAdapter("mock_dojah")).toBeNull();
    expect(ngnAccountAdapter).toThrow("Simulation unavailable");
    expect(getPayoutProvider).toThrow("No approved payout provider");
    await expect(paymentGateway.verifyTransaction("fixture")).rejects.toThrow("Verification unavailable");
    await expect(mockSudoAdapter.issueCard(userId)).rejects.toThrow("Simulation unavailable");
    await expect(mockFincraAdapter.verifyInflow("fixture")).rejects.toThrow("Simulation unavailable");
    await expect(applyKycWebhookResult({userId,method:"nin",decision:"verified"})).rejects.toThrow(UnverifiedKycIntegrationError);
  });
  it.each(["KONEK_PROVIDER_DISABLED","KONEK_PROGRAMME_REVOKED"])("honours %s independently of production mode",flag=>{
    expect(newOrdersAllowed()).toBe(true);
    vi.stubEnv(flag,"true");
    expect(newOrdersAllowed()).toBe(false);
  });
});
