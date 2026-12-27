import {afterEach,expect,it,vi} from "vitest";
import {businessFetch,workspaceExport} from "./scopedFetch";

afterEach(()=>vi.unstubAllGlobals());
it("binds export permission to the rendered workspace and prevents a caller overriding it",async()=>{
 const root={dataset:{businessScope:"company-a",workspaceUser:"employee"}};
 vi.stubGlobal("document",{querySelector:()=>root});
 const send=vi.fn(async (_url:string,options:RequestInit)=>{
  expect(new Headers(options.headers).get("x-konek-workspace")).toBe("company-a");
  expect(options.cache).toBe("no-store");
  return "authorized";
 });
 vi.stubGlobal("fetch",send);
 const run=()=>businessFetch("/api/business/commerce",{headers:{"x-konek-workspace":"company-b"}});
 expect(await workspaceExport("company-b",run)).toBeUndefined();
 expect(await workspaceExport("company-a",run)).toBe("authorized");
 expect(send).toHaveBeenCalledTimes(1);
});
it.each(["actor","company","remount","signout"])("drops pending exports on %s change",async change=>{
 let root:{dataset:{businessScope:string;workspaceUser:string}}|null={dataset:{businessScope:"a",workspaceUser:"one"}};
 vi.stubGlobal("document",{querySelector:()=>root});
 const pending=workspaceExport("a",async()=>"private rows");
 if(change==="actor")root.dataset.workspaceUser="two";
 if(change==="company")root.dataset.businessScope="b";
 if(change==="remount")root={dataset:{...root.dataset}};
 if(change==="signout")root=null;
 expect(await pending).toBeUndefined();
});

it("invalidates the active workspace on session expiry, but not a role denial",async()=>{
 const root={dataset:{businessScope:"company-a",workspaceUser:"employee"}};
 vi.stubGlobal("document",{querySelector:()=>root});
 const dispatchEvent=vi.fn();
 vi.stubGlobal("window",{dispatchEvent});
 vi.stubGlobal("fetch",vi.fn().mockResolvedValueOnce(new Response(null,{status:403})).mockResolvedValueOnce(new Response(null,{status:401})));
 await businessFetch("/api/business/me");
 expect(dispatchEvent).not.toHaveBeenCalled();
 await businessFetch("/api/business/me");
 expect(dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({type:"konek:session-expired"}));
});
it("discards a late response after a workspace remount",async()=>{
 let root={dataset:{businessScope:"first",workspaceUser:"user"}};
 vi.stubGlobal("document",{querySelector:()=>root});
 vi.stubGlobal("fetch",async()=>Response.json({}));
 const read=businessFetch("/api/business/me");
 root={dataset:{...root.dataset}};
 await expect(read).rejects.toThrow("Workspace changed");
});
