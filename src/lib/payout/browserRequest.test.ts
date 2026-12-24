import { afterEach, expect, it, vi } from "vitest";
import { postPayout } from "./browserRequest";

afterEach(() => { vi.unstubAllGlobals(); });

it("reuses the instruction after lost, malformed and pending responses until confirmed", async () => {
  const store = new Map<string,string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => store.get(k), setItem: (k: string,v: string) => store.set(k,v),
    removeItem: (k: string) => store.delete(k),
  });
  const send = vi.fn().mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json({ status: "pending", txnId: "original" }, { status: 202 }))
    .mockResolvedValue(Response.json({ status: "delivered", txnId: "original" }));
  vi.stubGlobal("fetch", send);
  const submit = () => postPayout("/api/withdrawals", "fixture-bank", 10000, { bankAccountId: "fixture-bank", pin: "fixture-pin" });
  await expect(submit()).rejects.toThrow("timeout");
  await expect(submit()).rejects.toThrow("Unconfirmed");
  await submit();
  expect(JSON.stringify([...store])).not.toContain("fixture");
  await submit();
  expect(store.size).toBe(0);
  send.mockResolvedValueOnce(Response.json({ status: "failed", txnId: "next" }));
  await submit();
  const keys = send.mock.calls.map(call => JSON.parse(call[1].body).idempotencyKey);
  expect(new Set(keys.slice(0,4)).size).toBe(1);
  expect(keys[4]).not.toBe(keys[0]);
});
