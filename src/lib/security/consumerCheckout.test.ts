import {afterEach, beforeEach, expect, it, vi} from "vitest";
import {consumerCheckoutAllowed, newOrdersAllowed} from "./programmes";
import {GET, POST} from "@/app/api/demo/route";
import {getSessionUserId} from "@/lib/auth/session";

vi.mock("@/lib/auth/session", () => ({getSessionUserId:vi.fn(async () => null)}));

beforeEach(() => {
  vi.stubEnv("NODE_ENV","test");
  for (const [name,value] of Object.entries({
    APP_ENV:"test", VERCEL:"", VERCEL_ENV:"", NEXT_PUBLIC_TEST_CHECKOUT:"true",
    KONEK_PROVIDER_DISABLED:"true", KONEK_PROGRAMME_REVOKED:"true",
    KONEK_LIVE_ROUTES:"", ENABLE_MOCKS:"false", RAVIION_ISOLATED_CHECKOUT:"true"
  })) vi.stubEnv(name,value);
});
afterEach(() => {vi.unstubAllEnvs(); vi.clearAllMocks();});

it("keeps authentication and the order lock in the isolated checkout",async()=>{
  expect(consumerCheckoutAllowed()).toBe(true);
  expect(newOrdersAllowed()).toBe(false);
  expect((await GET(new Request("https://fixture.invalid/api/demo?area=personal"))).status).toBe(401);
});
it.each([
  ["NODE_ENV","production"],["APP_ENV","production"],["APP_ENV","staging"],
  ["APP_ENV",""],["VERCEL","1"],["VERCEL_ENV","preview"],["VERCEL_ENV","production"],
  ["KONEK_PROVIDER_DISABLED","false"],["KONEK_PROGRAMME_REVOKED","false"],
  ["ENABLE_MOCKS","true"],["KONEK_LIVE_ROUTES","airtime"],
  ["RAVIION_ISOLATED_CHECKOUT",""],["NEXT_PUBLIC_TEST_CHECKOUT","false"]
])("rejects reads and writes with %s=%s",async(key,value)=>{
  if(key==="NODE_ENV") vi.stubEnv("NODE_ENV","production");
  else vi.stubEnv(key,value);
  expect(consumerCheckoutAllowed()).toBe(false);
  for(const area of ["personal","agent"]) for(const method of ["GET","POST"]) {
    const response=await (method==="POST"?POST:GET)(new Request("https://fixture.invalid/api/demo?area="+area,{method}));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({error:"Test payments unavailable."});
  }
  expect(getSessionUserId).not.toHaveBeenCalled();
});
it("keeps the separately gated Business route behind authentication",async()=>{
  vi.stubEnv("VERCEL_ENV","production");
  const url="https://fixture.invalid/api/business/payment-tests?area=business";
  expect((await GET(new Request(url))).status).toBe(401);
  vi.stubEnv("KONEK_PROVIDER_DISABLED","false");
  expect((await GET(new Request(url))).status).toBe(404);
});

it("only admits the protected preview database and keeps orders locked",()=>{
 const config={APP_ENV:"prelaunch",VERCEL:"1",VERCEL_ENV:"preview",RAVIION_TEST_STORE:"store_cFpMxORz1aXZC6Vf",RAVIION_TEST_HOST:"test.neon.tech",DATABASE_URL:"postgresql://konek_preview02@test.neon.tech/neondb?sslmode=verify-full"};
 for(const [k,v] of Object.entries(config))vi.stubEnv(k,v);
 expect(consumerCheckoutAllowed()).toBe(true);
 expect(newOrdersAllowed()).toBe(false);
 for(const [k,v] of Object.entries(config)){
  vi.stubEnv(k,"production");
  expect(consumerCheckoutAllowed()).toBe(false);
  vi.stubEnv(k,v);
 }
});
