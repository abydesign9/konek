import { expect,it } from "vitest";
import { NextRequest } from "next/server";
import { middleware, config } from "@/middleware";

it("checks the exact origin for cookie-based API writes",()=>{
  expect(config.matcher).toContain("/api/:path*");
  for (const origin of ["https://other.invalid","https://fixture.invalid:9443","http://fixture.invalid","null"]) {
    const req=new NextRequest("https://fixture.invalid/api/wallet/fund",{method:"POST",headers:{origin,authorization:"fixture"}});
    expect(middleware(req).status).toBe(403);
  }
  expect(middleware(new NextRequest("https://fixture.invalid/api/support",{method:"POST",headers:{origin:"https://fixture.invalid"}})).status).toBe(200);
  expect(middleware(new NextRequest("https://fixture.invalid/api/webhooks/paystack",{method:"POST"})).status).toBe(200);
});
