import {afterEach, expect, it, vi} from "vitest";
import {sealStaff, openStaff, encryptPii, decryptPii} from "./pii";
afterEach(()=>vi.unstubAllEnvs());
const key=Buffer.alloc(32,5).toString("base64");
const context="staff-factor:fixture";
it("isolates staff enrollment from a malformed customer key",()=>{
  vi.stubEnv("PII_MASTER_KEY","malformed");
  vi.stubEnv("STAFF_ENVELOPE_KEY",key);
  const box=sealStaff("fixture",context);
  expect(box.keyId).toBe("staff-v1");
  expect(openStaff(box,context)).toBe("fixture");
  expect(()=>openStaff(box,"staff-factor:other")).toThrow();
  vi.stubEnv("STAFF_ENVELOPE_KEY",undefined);
  expect(()=>openStaff(box,context)).toThrow();
});
it("keeps legacy factors and customer envelopes readable",()=>{
  vi.stubEnv("PII_MASTER_KEY",Buffer.alloc(32,4).toString("base64"));
  const old=encryptPii("fixture",context);
  vi.stubEnv("STAFF_ENVELOPE_KEY",key);
  expect(openStaff(old,context)).toBe("fixture");
  expect(decryptPii(old,context)).toBe("fixture");
  vi.stubEnv("STAFF_ENVELOPE_KEY","invalid");
  expect(()=>sealStaff("fixture",context)).toThrow();
});
