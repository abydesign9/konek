import {expect,it,vi} from "vitest";
import {breakdown,total} from "./performance";
import {POST} from "@/app/api/admin/performance-export/route";

const access=vi.hoisted(()=>({getAdminSession:vi.fn(),roleHasPermission:vi.fn(),logAudit:vi.fn(),checkRateLimit:vi.fn()}));
vi.mock("@/lib/admin/session",()=>access);
vi.mock("@/lib/admin/permissions",()=>access);
vi.mock("@/lib/audit",()=>access);
vi.mock("@/lib/rateLimit",()=>access);
const rows=[
 {product:"data",day:"2026-12-24",orders:"3",ok:"1",failed:"2",sales:"20000",fees:"10"},
 {product:"data",day:"2026-12-25",orders:"2",ok:"2",failed:"0",sales:"40000",fees:"20"},
 {product:"airtime",day:"2026-12-25",orders:"1",ok:"1",failed:"0",sales:"10000",fees:"50"}
];
it("ranks product sales independently of fees",()=>{
 expect(breakdown(rows,"product","sales")[0]).toMatchObject({name:"data",sales:60000,failed:2});
 expect(breakdown(rows,"product","fees")[0]).toMatchObject({name:"airtime",fees:50});
 expect(total(rows)).toEqual({orders:6,ok:4,failed:2,sales:70000,fees:80});
});
it("groups all products by day, latest first",()=>{
 expect(breakdown(rows,"day","fees")[0]).toMatchObject({name:"2026-12-25",fees:70,sales:50000});
});
it("requires an authorized session and export reason before reading data",async()=>{
 const request=()=>new Request("https://example.invalid/api/admin/performance-export",{method:"POST",body:new URLSearchParams({view:"fees"})});
 expect((await POST(request())).status).toBe(401);
 access.getAdminSession.mockResolvedValue({role:"staff",adminUserId:"fixture"});
 expect((await POST(request())).status).toBe(403);
 expect(access.roleHasPermission).toHaveBeenCalledWith("staff","reconciliation.view");
 access.roleHasPermission.mockResolvedValue(true);
 expect((await POST(request())).status).toBe(400);
 expect(access.logAudit).not.toHaveBeenCalled();
});
