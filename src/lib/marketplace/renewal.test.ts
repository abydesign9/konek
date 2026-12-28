import {beforeEach,expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {GET} from "@/app/api/marketplace/catalog/route";
const mocks=vi.hoisted(()=>({plans:vi.fn(),query:vi.fn()}));
vi.mock("@/lib/db",()=>({query:mocks.query}));
vi.mock("@/lib/security/capabilities",()=>({visiblePlans:mocks.plans}));
vi.mock("@/lib/auth/session",()=>({getSessionUserId:async()=>"owner"}));
vi.mock("@/lib/fx",()=>({}));
const id="2500809f-a625-413a-b12c-c87516e4d827";
const request=(plan:string)=>GET(new NextRequest("https://fixture.invalid/api/marketplace/catalog?plan="+plan));
beforeEach(()=>{vi.resetAllMocks();mocks.plans.mockResolvedValue(new Set([id]));});
it("looks up an earlier eSIM only within the active visible catalogue at today's price",async()=>{
  mocks.query.mockResolvedValue({rows:[{id,currency:"NGN",display_price_minor:123400}]});
  const response=await request(id);
  expect(mocks.query).toHaveBeenCalledWith(expect.stringMatching(/id=ANY.*active = true.*id=\$2::uuid/),[[id],id]);
  expect((await response.json()).products[0]).toMatchObject({id,walletMinor:123400});
  expect(response.headers.get("cache-control")).toContain("no-store");
});
it("does not substitute another plan when the earlier one has gone",async()=>{
  mocks.query.mockResolvedValue({rows:[]});
  expect((await (await request(id)).json()).products).toEqual([]);
  expect((await request("invalid")).status).toBe(400);
  mocks.plans.mockResolvedValue(new Set());
  expect((await (await request(id)).json()).available).toBe(false);
  expect(mocks.query).toHaveBeenCalledTimes(1);
});
