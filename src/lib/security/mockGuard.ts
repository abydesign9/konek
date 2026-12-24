import { simulationAllowed } from "@/lib/security/programmes";
import { NextResponse } from "next/server";

// Mock endpoints are development stand-ins for real provider webhooks (a mock
// Paystack checkout, a mock bank inflow). They self-deliver a correctly-signed
// webhook to the production code path — which means anyone who can reach one in
// production could credit their own wallet without paying. They must therefore
// be unreachable unless mocks are explicitly enabled.
//
export const mocksEnabled = simulationAllowed;

// Returns a 404 response when mocks are disabled, or null when the caller may
// proceed. Call this as the very first line of every mock route handler.
export function mockDisabledResponse(): NextResponse | null {
  if (mocksEnabled()) return null;
  return NextResponse.json({ error: "not found" }, { status: 404 });
}
