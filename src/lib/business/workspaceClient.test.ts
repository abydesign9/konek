import {afterEach,describe,expect,it,vi} from "vitest";
import {businessLogin,businessPath,loadWorkspaces,selection,stillAuthorised,type Options} from "./workspaceClient";
const member={id:"first",name:"First",status:"verified",role:"finance",invitation:null,expires:null};
const owner={...member,id:"second",role:"owner"};
const invite={...member,id:"third",invitation:"pending"};
const options:Options={registration:true,user:"staff",choices:[member,owner,invite]};
afterEach(()=>vi.unstubAllGlobals());

describe("workspace continuity",()=>{
  it("only restores known local Business pages",()=>{
    for(const url of [null,"//external.invalid","/business/../admin","/business/%2e%2e","/business/books?token=private","/business/fake","/business\\other"])
      expect(businessPath(url)).toBeNull();
    expect(businessLogin("/business/books")).toBe("/business-login?next=/business/books");
    expect(businessLogin("/admin")).toBe("/business-login?next=/business");
  });
  it("restores support and rewards without forwarding private ticket IDs",()=>{
    for(const page of ["support","rewards"]){
      expect(businessLogin("/business/"+page)).toBe("/business-login?next=/business/"+page);
      expect(businessPath("/business/"+page+"?ticket=private")).toBeNull();
      expect(businessPath("/business/"+page+"#private")).toBeNull();
    }
  });
  it("never substitutes another company for a removed selection or pending invite",()=>{
    expect(selection(options,null)).toBeNull();
    expect(selection(options,"second")).toBe("second");
    expect(selection(options,"third")).toBeNull();
    expect(selection({...options,choices:[member]},"deleted")).toBeNull();
    expect(selection({...options,choices:[member]},null)).toBe("first");
    expect(selection({...options,choices:[invite]},null)).toBeNull();
    expect(selection({...options,choices:[]},null)).toBe("apply");
    expect(selection(options,"apply")).toBeNull();
  });
  it("rejects an old view on actor, membership, KYB or role changes",()=>{
    expect(stillAuthorised(options,options,"first")).toBe(true);
    expect(stillAuthorised(options,{...options,user:"another"},"first")).toBe(false);
    for(const choices of [[owner],[{...member,role:"viewer"}],[{...member,status:"pending"}],[{...member,invitation:"again"}]])
      expect(stillAuthorised(options,{...options,choices},"first")).toBe(false);
  });
  it.each([401,403,503])("distinguishes HTTP %s from an empty directory",async status=>{
    vi.stubGlobal("fetch",async()=>new Response(null,{status}));
    await expect(loadWorkspaces(new AbortController().signal)).rejects.toMatchObject({status});
  });
  it("does not treat a malformed service response as onboarding",async()=>{
    vi.stubGlobal("fetch",async()=>Response.json({user:"somebody"}));
    await expect(loadWorkspaces(new AbortController().signal)).rejects.toMatchObject({status:502});
  });
  it("allows a fresh read after an interrupted request without a cached directory",async()=>{
    const fetch=vi.fn().mockRejectedValueOnce(new TypeError("Offline")).mockResolvedValueOnce(Response.json(options));
    vi.stubGlobal("fetch",fetch);
    await expect(loadWorkspaces(new AbortController().signal)).rejects.toThrow("Offline");
    await expect(loadWorkspaces(new AbortController().signal)).resolves.toEqual(options);
    expect(fetch).toHaveBeenLastCalledWith("/api/workspaces",expect.objectContaining({cache:"no-store"}));
  });
});
