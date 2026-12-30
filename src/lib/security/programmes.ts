// There are currently no approved live programmes. A secret or feature flag
// alone is never authority to move funds. Add a reviewed route-specific policy
// with credential, revocation and provider checks before any live enablement.
export function simulationAllowed(): boolean {
  if (process.env.VERCEL_ENV || process.env.VERCEL || process.env.APP_ENV === "production") return false;
  if (process.env.APP_ENV && !["local","development","test"].includes(process.env.APP_ENV)) return false;
  if (process.env.ENABLE_MOCKS === "false") return false;
  return process.env.NODE_ENV === "test" ||
    (process.env.NODE_ENV === "development" && process.env.ENABLE_MOCKS === "true");
}

export function newOrdersAllowed(): boolean {
  return simulationAllowed() && process.env.KONEK_PROVIDER_DISABLED !== "true" &&
    process.env.KONEK_PROGRAMME_REVOKED !== "true";
}

export function requireProgramme() {
  if (!newOrdersAllowed()) throw new Error("Programme unavailable");
}

export function requireSimulation() {
  if (!simulationAllowed()) throw new Error("Simulation unavailable");
}

export function unavailable() {
  return Response.json({ error: "This service is currently unavailable.", code: "programme_unavailable" },
    { status: 503, headers: { "Cache-Control": "no-store" } });
}

// Server-only eligibility for the consumer demo desk. The public build flag
// expresses a UI preference, never authority to access synthetic records.
export function consumerCheckoutAllowed(): boolean {
  return (process.env.NODE_ENV === "test" || process.env.NODE_ENV === "development") &&
    ["test","local","development"].includes(process.env.APP_ENV ?? "") &&
    !process.env.VERCEL && !process.env.VERCEL_ENV &&
    process.env.RAVIION_ISOLATED_CHECKOUT === "true" &&
    process.env.NEXT_PUBLIC_TEST_CHECKOUT === "true" &&
    process.env.KONEK_PROVIDER_DISABLED === "true" &&
    process.env.KONEK_PROGRAMME_REVOKED === "true" &&
    process.env.ENABLE_MOCKS === "false" && !process.env.KONEK_LIVE_ROUTES?.trim();
}
