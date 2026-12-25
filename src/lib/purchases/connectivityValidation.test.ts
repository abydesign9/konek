import { describe, expect, it } from "vitest";
import { sanitizeRecipientExtra, validateSubscriber } from "./connectivityValidation";

describe("connectivity purchase validation", () => {
  it("accepts valid airtime and data recipients", () => {
    expect(validateSubscriber("airtime", "MTN", "08031234567")).toBeNull();
    expect(validateSubscriber("data", "mtn", "08031234567")).toBeNull();
    expect(validateSubscriber("data", "Airtel", "08031234567")).toBeNull();
  });

  it("rejects malformed and mismatched subscriber details", () => {
    expect(validateSubscriber("airtime", "MTN", "12345")).toContain("valid Nigerian");
    expect(validateSubscriber("data", "Unknown", "08031234567")).toContain("valid data network");
    expect(validateSubscriber("electricity", "Unknown", "12345678901")).toContain("electricity provider");
  });

  it("accepts bill identifiers and strips unrelated recipient fields", () => {
    expect(validateSubscriber("cable", "DSTV", "1234567890")).toBeNull();
    expect(validateSubscriber("electricity", "IKEDC", "12345678901")).toBeNull();
    expect(
      sanitizeRecipientExtra({
        meterType: "prepaid",
        customerName: "Test",
        unexpected: "drop",
      })
    ).toEqual({ meterType: "prepaid", customerName: "Test" });
  });
});
