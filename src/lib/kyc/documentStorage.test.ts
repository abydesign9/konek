import { afterEach,expect,it,vi } from "vitest";
import { readPrivateDocument,storePrivateDocument } from "./documentStorage";
afterEach(()=>{vi.unstubAllEnvs();});
it.each(["public/uploads",".next/static/private"])("rejects a served document root %s",async root=>{
  vi.stubEnv("KYC_DOCUMENT_STORAGE_DIR",root);
  await expect(storePrivateDocument({userId:"fixture",bytes:Buffer.from("%PDF-fixture")})).rejects.toThrow("Private storage required");
});
it("rejects a key owned by someone else before reading",async()=>{
  await expect(readPrivateDocument({userId:"fixture",storageKey:"other/id.json"})).rejects.toThrow("owner mismatch");
});
