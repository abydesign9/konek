import { runAdapterContract } from "./adapterContract";
import { mockVtuAdapter, mockVtuAdapter2 } from "./mockVtu";
import { PurchaseParams } from "./types";
import { describe, expect, it } from "vitest";

// The mock adapters are the reference implementation of the VendorAdapter
// contract — they must pass the same conformance suite every real adapter will.
function params(overrides: Partial<PurchaseParams> = {}): PurchaseParams {
  return {
    reference: "ref-" + Math.random().toString(36).slice(2),
    serviceType: "airtime",
    network: "mtn",
    phone: "08031234567", // delivers in the mock (does not end in 0000/9999)
    amountMinor: 10000,
    ...overrides,
  };
}

runAdapterContract("mock_vtu", mockVtuAdapter, {
  serviceType: "airtime",
  makePurchaseParams: params,
  failedPhone: "08030000", // ends in 0000 -> mock declines
});

runAdapterContract("mock_vtu_2", mockVtuAdapter2, {
  serviceType: "data",
  makePurchaseParams: (o) => params({ serviceType: "data", planExternalId: "mtn-1gb-30d", ...o }),
  failedPhone: "08030000",
});

describe("mock VTU pending token recovery", () => {
  it("returns an electricity token only after requery confirms delivery", async () => {
    const purchase = await mockVtuAdapter.purchase({
      reference: "phase3c-electricity",
      serviceType: "electricity",
      network: "IKEDC",
      phone: "12345678901",
      amountMinor: 100000,
    });

    expect(purchase.status).toBe("delivered");
    expect((await mockVtuAdapter.verify("not-issued")).status).toBe("pending");
  });

  it("recovers a pending electricity token through verify", async () => {
    const purchase = await mockVtuAdapter.purchase({
      reference: "phase3c-pending-electricity",
      serviceType: "electricity",
      network: "IKEDC",
      phone: "1234569999",
      amountMinor: 100000,
    });
    expect(purchase.status).toBe("pending");

    const verified = await mockVtuAdapter.verify(purchase.vendorRef);
    expect(verified.status).toBe("delivered");
    expect((await mockVtuAdapter.verify(purchase.vendorRef)).token).toBe(verified.token);
    expect(verified.token).toMatch(/^\d{20}$/);
  });
});
