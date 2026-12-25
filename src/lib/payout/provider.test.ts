import { afterEach, expect, it, vi } from "vitest";
import { getPayoutProvider, isPayoutConfigured } from "./provider";

afterEach(() => { vi.unstubAllEnvs(); });

it("refuses the simulator in production even with a configured key", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("PAYSTACK_SECRET_KEY", "synthetic");
  expect(isPayoutConfigured()).toBe(false);
  expect(() => getPayoutProvider()).toThrow("No approved payout provider");
});

it("refuses a production deployment with a conflicting local mode", () => {
  vi.stubEnv("VERCEL_ENV", "production");
  expect(() => getPayoutProvider()).toThrow("No approved payout provider");
});
