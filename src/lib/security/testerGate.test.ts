import {createHash} from "node:crypto";
import {afterEach,expect,it,vi} from "vitest";
import {testerGate} from "./testerGate";

afterEach(()=>vi.unstubAllEnvs());
it("protects prelaunch previews even without a valid tester digest",()=>{
  vi.stubEnv("VERCEL_ENV","preview");
  vi.stubEnv("APP_ENV","prelaunch");
  const header="Basic "+Buffer.from("fixture:sample").toString("base64");
  vi.stubEnv("TESTER_HEADER_SHA256","");
  expect(testerGate(header)).toBe("deny");
  vi.stubEnv("TESTER_HEADER_SHA256",createHash("sha256").update(header).digest("hex"));
  for(const value of [null,"",header+"a","Bearer sample"])expect(testerGate(value)).toBe("deny");
  expect(testerGate(header)).toBe("allow");
  vi.stubEnv("VERCEL_ENV","production");
  expect(testerGate(null)).toBe("off");
});
