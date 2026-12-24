import { describe, expect, it, vi } from "vitest";
import { assertBalanced } from "./ledger/assertBalanced";
import { LedgerImbalanceError } from "./ledger/types";
import { failoverChain, type SupplierOption } from "./marketplace/selection";
import { runFailover } from "./marketplace/failover";

function supplier(id: string, costMinor: number): SupplierOption {
  return {
    supplierId: id,
    supplierProductId: id + "-plan",
    supplierSku: id + "-sku",
    costMinor,
    currency: "USD",
    stockStatus: "in_stock",
    apiStatus: "ok",
    active: true,
    purchasePriority: 1,
    successRate: null,
    averageResponseMs: null,
    supplierEnabled: true,
    supplierHealthy: true,
    circuitOpen: false,
  };
}

describe("Existing purchase and posting contracts", () => {
  it("skips a disabled preferred supplier and retains the accepting supplier's reference", async () => {
    const options = [
      { ...supplier("disabled", 100), supplierEnabled: false },
      supplier("backup", 400),
      supplier("available", 300),
    ];
    const chain = failoverChain(options, { recommendedSupplierId: "disabled" });
    const send = vi.fn(async () => ({ status: "pending" as const, vendorRef: "fixture-order" }));
    const result = await runFailover(chain, send);
    expect(send).toHaveBeenCalledExactlyOnceWith(options[2], 1);
    expect(result.outcome).toBe("pending");
    expect(result.winner).toMatchObject({
      supplierId: "available",
      supplierProductId: "available-plan",
      vendorRef: "fixture-order",
    });
  });

  it("balances the gross receipt, fee and customer amount independently of another currency", () => {
    const receipt = [
      { accountId: "gateway", currency: "USD", amountMinor: -50000 },
      { accountId: "wallet", currency: "USD", amountMinor: 49600 },
      { accountId: "fee", currency: "USD", amountMinor: 400 },
    ];
    expect(() => assertBalanced(receipt)).not.toThrow();
    const mixed = receipt.map(entry => entry.accountId === "fee" ? { ...entry, currency: "GBP" } : entry);
    expect(() => assertBalanced(mixed)).toThrow(LedgerImbalanceError);
  });
});
