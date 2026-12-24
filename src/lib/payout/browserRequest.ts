// A missing response is not a rejection. Keep the same key across reloads
// in this tab until the server confirms an outcome. Never store a PIN.
export async function postPayout(path: string, destination: string, amount: number,
  body: { bankAccountId: string; pin: string } | { vendorId: string }) {
  const digest = await crypto.subtle.digest("SHA-256",
    new TextEncoder().encode(JSON.stringify([path, destination, amount])));
  const slot = "payout:" + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  const key = sessionStorage.getItem(slot) || crypto.randomUUID();
  sessionStorage.setItem(slot, key);
  const res = await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, amountMinor: amount, idempotencyKey: key }),
    signal: AbortSignal.timeout(30000),
  });
  const data = await res.json();
  if (res.status >= 500 || !data || typeof data !== "object") throw new Error("Unconfirmed payout");
  if (res.ok) {
    const reference = "vendorId" in body ? data.transferId : data.txnId;
    if (typeof reference !== "string" || !reference || !["delivered", "failed", "pending", "returned", "reversed"].includes(data.status))
      throw new Error("Unconfirmed payout");
    if (data.status !== "pending" && sessionStorage.getItem(slot) === key) sessionStorage.removeItem(slot);
  }
  return { res, data };
}
