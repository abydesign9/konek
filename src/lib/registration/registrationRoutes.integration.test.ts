import {createHmac,randomBytes,randomUUID} from "node:crypto";
import bcrypt from "bcryptjs";
import {afterAll,beforeAll,describe,expect,it,vi} from "vitest";
import {registration} from "./service";
import {NextRequest} from "next/server";
import {POST as prices} from "@/app/api/admin/rates/catalog/import/route";
import {deactivateAdminUser,suspensionHistory} from "@/lib/admin/adminUsers";
import {POST as customer} from "@/app/api/business/registration/route";
import {POST as staff} from "@/app/api/admin/registration/route";
import {createAdminSession} from "@/lib/admin/session";
import {GET as roleMatrix} from "@/app/api/admin/roles/route";
import {requireAdminPageSession} from "@/lib/admin/toolAccess";
import {createSession,getSessionUserId} from "@/lib/auth/session";
import {verifyPasswordLogin} from "@/lib/auth/password";
import {applyAsBusiness} from "@/lib/business/businessService";
import {sealStaff} from "@/lib/crypto/pii";
import {query} from "@/lib/db";
import {initial,type State} from "./model";

// Stand in for Next's per-request cookie transport only. Production session
// creation, signature checks, staff factors, grants and PostgreSQL are real.
const browser=vi.hoisted(()=>({jar:new Map<string,string>()}));
vi.mock("next/headers",()=>({headers:()=>({get:()=>"business"}),cookies:()=>({
  get:(name:string)=>browser.jar.has(name)?{value:browser.jar.get(name)}:undefined,
  set:(name:string,value:string)=>browser.jar.set(name,value)
})}));

describe.skipIf(!process.env.DATABASE_URL)("signed registration endpoints on the synthetic socket",()=>{
  const code="TEST_"+randomUUID().slice(0,8).toUpperCase();
  const jars=new Map<string,Map<string,string>>();
  const owner=randomUUID(),manager=randomUUID(),first=randomUUID(),second=randomUUID(),finance=randomUUID();
  let company:string;
  const cfg=initial("Synthetic registration","BN");
  Object.assign(cfg,{eligibility:"Fixture",instructions:"Test only",terms:"Test terms",duration:"Test estimate",
    description:"Fixture",requirements:"Initial requirements"});
  cfg.fields.find(f=>f.type==="declaration")!.required=true;
  cfg.costs.fixed=27500;
  const publish={action:"publish",code,config:cfg,version:0,enabled:true,effective:"2020-01-01",authorised:true};
  async function call(actor:string,input:object={},expected:number|number[]=200,workspace=company){
    browser.jar=jars.get(actor)??new Map();
    const handler=actor===owner?customer:staff;
    const result=await handler(new Request("https://fixture.invalid/api/"+(actor===owner?"business":"admin")+"/registration",{
      method:"POST",headers:{"content-type":"application/json","x-konek-workspace":workspace},body:JSON.stringify(input)
    }));
    expect(result.headers.get("Cache-Control")).toContain("no-store");
    const data=await result.json();
    if(Array.isArray(expected)){
      expect(expected,data.error).toContain(result.status);
      return result.status;
    }
    expect(result.status,data.error).toBe(expected);
    return data;
  }
  const detail=async(actor:string,id:string)=>((await call(actor,{id})) as State).detail!;
  async function act(actor:string,id:string,body:object,status=200){
    return call(actor,{id,revision:(await detail(actor,id)).revision,...body},status);
  }
  beforeAll(async()=>{
    const {rowCount}=await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AND current_setting('listen_addresses')=''");
    if(!rowCount)throw Error("Synthetic fixture only");
    for(const key of ["ADMIN_SECRET","SESSION_SECRET","PII_MASTER_KEY","STAFF_ENVELOPE_KEY"])
      vi.stubEnv(key,randomBytes(32).toString("base64"));
    vi.stubEnv("BUSINESS_BOOKS","true");
    vi.stubEnv("ASSISTED_REGISTRATION","true");
    for(const [id,role] of [[owner,""],[first,"cac_officer"],[second,"cac_officer"],[manager,"cac_manager"],[finance,"cac_finance"]]){
      const email=id+"@example.invalid",password=randomUUID();
      browser.jar=new Map();jars.set(id,browser.jar);
      await query("INSERT INTO users(id,email,full_name,password_hash,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Test Person',$3,2,'verified',$4)",
        [id,email,await bcrypt.hash(password,4),id.slice(0,8)]);
      if(!role){
        const login=await verifyPasswordLogin(email,password);
        await createSession(login.userId,{business:true,verifiedHash:login.verifiedHash});
        continue;
      }
      await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,$3)",[id,email,role]);
      const seed=randomBytes(20);
      await query("INSERT INTO admin_factors(admin_id,seed_envelope) VALUES($1,$2)",[id,sealStaff(seed.toString("base64"),"staff-factor:"+id)]);
      const step=Buffer.alloc(8);step.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
      const mac=createHmac("sha1",seed).update(step).digest();
      const otp=String((mac.readUInt32BE(mac[19]&15)&0x7fffffff)%1000000).padStart(6,"0");
      expect(await createAdminSession(email,password,otp)).toBe(true);
    }
    company=(await applyAsBusiness(owner,{registered:false,brand:"Synthetic studio"})).businessAccountId;
    await call(manager,publish);
  },30000);
  afterAll(()=>{jars.clear();browser.jar.clear();vi.unstubAllEnvs();});

  it("transfers a submitted case, retains history and revokes the prior officer's message and file access",async()=>{
    await call(owner,{},403,randomUUID());
    const {id}=await call(owner,{action:"start",code,version:1});
    await act(owner,id,{action:"upload",category:"customer",slot:"Proof",data:Buffer.from("%PDF-1.4\nTest\n%%EOF").toString("base64")});
    await act(owner,id,{action:"upload",category:"customer",slot:"Sample",sample:true});
    await call(manager,{id},403);
    await act(owner,id,{action:"submit",answers:{declaration:"yes"},consent:true});
    await act(manager,id,{action:"assign",officer:finance},400);
    await act(manager,id,{action:"assign",officer:first});
    await act(first,id,{action:"assign",officer:second},403);
    await act(first,id,{action:"review",file:(await detail(first,id)).files[0].id,status:"Approved",message:"Test review"},403);
    await act(first,id,{action:"message",message:"First officer reply"});
    await act(first,id,{action:"note",message:"Private transfer detail"});
    const before=await detail(first,id),file=before.files[0].id;
    await call(second,{id,action:"download",file},403);
    await act(manager,id,{action:"assign",officer:second});
    await call(first,{id},403);
    await call(first,{id,action:"download",file},403);
    await call(first,{id,revision:before.revision,action:"message",message:"Stale reply"},403);
    expect(((await call(first)) as State).cases.some(x=>x.id===id)).toBe(false);
    const after=await detail(second,id);
    expect(after.events.map(e=>e.message)).toContain("Private transfer detail");
    expect((await call(second,{id,action:"download",file})).contents[0].id).toBe(file);
    const publicView=await detail(owner,id);
    expect(publicView.events.map(e=>e.message)).toContain("First officer reply");
    expect(JSON.stringify(publicView)).not.toContain("Private transfer detail");
    await act(owner,id,{action:"cancel",message:"End transfer fixture"});
  },30000);

  it("keeps a signed-in workspace employee out of direct staff URLs and APIs",async()=>{
    const employee=randomUUID(),email=employee+"@example.invalid",password=randomUUID();
    await query("INSERT INTO users(id,email,full_name,password_hash,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Test employee',$3,2,'verified',$4)",
      [employee,email,await bcrypt.hash(password,4),employee.slice(0,8)]);
    await query("INSERT INTO business_team_members(business_account_id,user_id,role,invited_by) VALUES($1,$2,'viewer',$3)",[company,employee,owner]);
    browser.jar=new Map();
    const login=await verifyPasswordLogin(email,password);
    await createSession(login.userId,{business:true,verifiedHash:login.verifiedHash});
    expect(await getSessionUserId()).toBe(employee);
    expect((await roleMatrix()).status).toBe(401);
    await expect(requireAdminPageSession()).rejects.toMatchObject({digest:expect.stringContaining("/admin/login")});
  });
  it("revokes both sessions, returns three cases for assignment and preserves the staff decision",async()=>{
    const admin=randomUUID(),officer=randomUUID();
    for(const [id,role] of [[admin,"super_admin"],[officer,"cac_officer"]]){
      const email=id+"@example.invalid";
      await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Officer',$3)",[id,email,id.slice(0,8)]);
      await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,$3)",[id,email,role]);
    }
    for(let i=0;i<2;i++)await query("INSERT INTO admin_sessions(id,admin_id,user_id,expires_at) VALUES($1,$2,$2,now()+interval '1 hour')",[randomUUID(),officer]);
    const records=[];
    for(let i=0;i<3;i++){
      const actor=randomUUID();
      await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Test owner',2,'verified',$3)",[actor,actor+"@example.invalid",actor.slice(0,8)]);
      const account=(await applyAsBusiness(actor,{registered:false,brand:"Synthetic business "+i})).businessAccountId;
      const workspace={actor,company:account,staff:false};
      const {id}=await registration(workspace,{action:"start",code,version:1}) as {id:string};
      await registration(workspace,{id,revision:1,action:"submit",answers:{declaration:"yes"},consent:true});
      await act(manager,id,{action:"assign",officer});
      records.push(id);
    }
    expect(await deactivateAdminUser(officer,manager,"Access review")).toBe(false);
    expect(await deactivateAdminUser(admin,admin,"Access review")).toBe(false);
    expect(await deactivateAdminUser(officer,admin,"Unlisted")).toBe(false);
    expect(await deactivateAdminUser(officer,admin,"Access review")).toBe(true);
    expect((await query("SELECT 1 FROM admin_sessions WHERE admin_id=$1 AND revoked_at IS NOT NULL",[officer])).rowCount).toBe(2);
    expect((await query("SELECT 1 FROM assisted.cases WHERE id=ANY($1::uuid[]) AND officer IS NULL",[records])).rowCount).toBe(3);
    const audit=(await query("SELECT * FROM ops_history WHERE subject=$1 AND action='suspend_staff'",[officer])).rows[0];
    expect(audit).toMatchObject({actor:admin,area:"controls",reason:"Access review",before_value:{active:true},after_value:{active:false,sessions:2}});
    expect(audit.after_value.applications).toHaveLength(3);
    expect(JSON.stringify(audit)).not.toMatch(/@|account_number|password/);
    const copy=(await suspensionHistory()).find(row=>row.id===audit.id)!;
    expect(copy).toMatchObject({reason:"Access review",actor:"…"+admin.slice(-6),subject:"…"+officer.slice(-6),
      previous:"Active",current:"Suspended",scope:audit.before_value.role,created_at:audit.created_at});
    expect(Object.keys(copy).sort()).toEqual(["actor","created_at","current","id","previous","reason","scope","subject"]);
    await expect(query("UPDATE ops_history SET reason='Changed' WHERE id=$1",[audit.id])).rejects.toThrow();
    await expect(query("DELETE FROM ops_history WHERE id=$1",[audit.id])).rejects.toThrow();
    for(const id of records)expect((await detail(manager,id)).officer).toBeNull();
  });
  it("denies a catalogue change from an officer without pricing access",async()=>{
    browser.jar=jars.get(first)!;
    const response=await prices(new NextRequest("https://fixture.invalid/api/admin/rates/catalog/import",{method:"POST",body:"{}"}));
    expect(response.status).toBe(403);
  });
  it("isolates test checkout and blocks duplicate or unresolved charges",async()=>{
    const {id}=await call(owner,{action:"start",code,version:1});
    await act(owner,id,{action:"submit",answers:{declaration:"yes"},consent:true});
    const pay={action:"testCheckout",outcome:"Confirmed",amount:27500,consent:true};
    await act(owner,id,{...pay,amount:100},400);
    await act(finance,id,pay,403);
    const before=await detail(owner,id);
    vi.stubEnv("VERCEL_ENV","production");
    try{await call(owner,{...pay,id,revision:before.revision},403);}finally{vi.stubEnv("VERCEL_ENV","");}
    const charge={action:"testCheckout",consent:true,amount:27500};
    await act(owner,id,{...charge,adapter:"transfer",scenario:"approve"},400);
    await act(owner,id,{...charge,adapter:"card",scenario:"decline"});
    await act(owner,id,{...charge,adapter:"transfer"});
    await act(owner,id,pay,409);
    const result=await detail(owner,id);
    expect(result.payments.map(p=>p.kind)).toEqual(["Failed","Pending"]);
    expect(result.payments[0].reference).toMatch(/^TEST-CARD-/);
    expect(result.payments[1].reference).toMatch(/^TEST-TRANSFER-/);
    await act(finance,id,{action:"payment",amount:27500,status:"Failed",reference:"TEST-"+randomUUID()});
    const revision=(await detail(owner,id)).revision;
    const attempts=await Promise.all([1,2].map(()=>call(owner,{...pay,id,revision},[200,409])));
    expect(attempts.sort()).toEqual([200,409]);
    expect((await detail(owner,id)).payments.filter(p=>p.kind==="Confirmed")).toHaveLength(1);
    await act(owner,id,{action:"refund",message:"Finish test"});
    await act(finance,id,{action:"payment",amount:27500,status:"Refunded",reference:"TEST-"+randomUUID()});
  },30000);

  it("preserves the paid quote, records one full refund under contention and checks the next application version",async()=>{
    const {id}=await call(owner,{action:"start",code,version:1});
    await act(owner,id,{action:"submit",answers:{declaration:"yes",names:"First name"},consent:true});
    const confirmed={action:"payment",status:"Confirmed",reference:"TEST-"+randomUUID(),amount:27500};
    await act(finance,id,confirmed);
    const fields=cfg.fields.map(field=>field.key==="ownership"?{...field,required:true}:field);
    await call(manager,{...publish,version:1,config:{...cfg,fields,requirements:"Changed requirements",costs:{...cfg.costs,fixed:49000}}});
    const original=await detail(owner,id);
    expect(original).toMatchObject({total:27500,version:1,config:{requirements:"Initial requirements"},submitted:{names:"First name"}});
    expect(original.charges).toEqual({government:0,passed:0,service:27500,tax:0});
    expect(original.price).toBeNull();
    expect(original.config.costs).toBeUndefined();
    expect(original.config.fields.find(field=>field.key==="ownership")?.required).toBeFalsy();
    const refund={...confirmed,status:"Refunded",reference:"TEST-"+randomUUID()};
    await act(finance,id,refund,400);
    await act(owner,id,{action:"refund",message:"Cancel registration"});
    await act(owner,id,{action:"refund",message:"Duplicate"},403);
    await act(manager,id,refund,403);
    await act(finance,id,{...refund,amount:49000},400);
    const revision=(await detail(finance,id)).revision;
    const requests=await Promise.all([0,1].map(()=>call(finance,{...refund,id,revision,reference:"TEST-"+randomUUID()},[200,409])));
    expect(requests.sort()).toEqual([200,409]);
    await act(finance,id,refund,400);
    const result=await detail(owner,id);
    expect(result).toMatchObject({stage:"Refunded",payment:"Refunded",total:27500});
    expect(result.payments.map(p=>[p.kind,p.amount])).toEqual([["Confirmed",27500],["Refunded",27500]]);
    await call(owner,{action:"start",code,version:1},409);
    const next=await call(owner,{action:"start",code,version:2});
    expect(await detail(owner,next.id)).toMatchObject({total:49000,config:{requirements:"Changed requirements"}});
    const submit={action:"submit",answers:{declaration:"yes",names:"Next name"},consent:true};
    await act(owner,next.id,submit,400);
    await act(owner,next.id,{...submit,answers:{...submit.answers,ownership:"Synthetic owner"}});
    expect(await detail(owner,next.id)).toMatchObject({version:2,submitted:{ownership:"Synthetic owner"}});
    await query("UPDATE admin_sessions SET revoked_at=now() WHERE admin_id=$1",[finance]);
    await call(finance,{id},401);
    await query("DELETE FROM sessions WHERE user_id=$1",[owner]);
    await call(owner,{id},401);
  },30000);
});
