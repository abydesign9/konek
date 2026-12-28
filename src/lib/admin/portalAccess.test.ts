import {beforeEach,expect,it,vi} from "vitest";
import {GET as staff} from "@/app/api/admin/admin-users/route";
import {GET as agents} from "@/app/api/admin/agents/route";
import {GET as partners} from "@/app/api/admin/partners/route";
import {GET as vendors} from "@/app/api/admin/vendors/route";
import {GET as history} from "@/app/api/admin/reconciliation-runs/route";
import {GET as roles} from "@/app/api/admin/roles/route";
import {requireAdminTool} from "./toolAccess";

const access=vi.hoisted(()=>({session:vi.fn(),check:vi.fn(),query:vi.fn(),list:vi.fn(),roleNames:vi.fn(),matrix:vi.fn()}));
vi.mock("./session",()=>({getAdminSession:access.session}));
vi.mock("@/lib/db",()=>({query:access.query}));
vi.mock("./adminUsers",()=>({listAdminUsers:access.list}));
vi.mock("./permissions",()=>({roleHasPermission:access.check,listRoles:access.roleNames,getRolePermissionMatrix:access.matrix}));
vi.mock("next/navigation",()=>({redirect:(path:string)=>{throw Error("Redirect to "+path);}}));
beforeEach(()=>{
 vi.resetAllMocks();
 access.session.mockResolvedValue({role:"support"});access.check.mockResolvedValue(false);
});
it("rejects an absent session before reading any operational data",async()=>{
 access.session.mockResolvedValue(null);
 for(const get of [staff,agents,partners,vendors,history,roles])expect((await get()).status).toBe(401);
 expect(access.check).not.toHaveBeenCalled();expect(access.query).not.toHaveBeenCalled();
});
it("denies unrelated queues even with a valid staff account",async()=>{
 for(const get of [staff,agents,partners,vendors,history,roles])expect((await get()).status).toBe(403);
 expect(access.query).not.toHaveBeenCalled();expect(access.list).not.toHaveBeenCalled();expect(access.matrix).not.toHaveBeenCalled();
});
it("only returns role names when the member can invite staff but cannot edit grants",async()=>{
 access.check.mockImplementation(async (_role,k)=>k==="admin_users.manage");
 access.roleNames.mockResolvedValue([{name:"support"}]);
 expect(await (await roles()).json()).toEqual({roles:[{name:"support"}]});
 expect(access.matrix).not.toHaveBeenCalled();
});
it("checks the current permission again on direct page navigation",async()=>{
 access.query.mockResolvedValueOnce({rows:[{permission_key:"funding.approve"}]}).mockResolvedValueOnce({rows:[]});
 await requireAdminTool("finance","/admin/funding");
 await expect(requireAdminTool("finance","/admin/funding")).rejects.toThrow("Redirect to /admin");
});
