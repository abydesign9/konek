import {beforeAll,it,expect,vi} from "vitest";
import {randomUUID} from "node:crypto";
import {NextRequest} from "next/server";
import {query} from "@/lib/db";
import {POST as createFaq} from "@/app/api/admin/faqs/route";
import {PATCH as reviewFaq} from "@/app/api/admin/faqs/[id]/route";
import {addAdminReply,getSupportStats} from "@/lib/support/supportService";
import {listPublishedFaqs} from "@/lib/support/faqService";
import {GET as read,PUT as update} from "@/app/api/admin/content-pages/[slug]/route";
import {GET as matrix,POST as change} from "@/app/api/admin/kyc/config/route";
import {GET as review,POST as release} from "@/app/api/admin/agents/[id]/pay-commissions/route";
import {recordCommissionIfAgent} from "@/lib/agents/agentService";
import {isActiveAgent} from "@/lib/agents/agentProgram";
import {getOrCreateAccount,getPlatformAccount} from "@/lib/ledger/accounts";
import {getBalance} from "@/lib/ledger/balance";
import {postJournal} from "@/lib/ledger/postJournal";

const staff={adminUserId:randomUUID(),email:"reviewer@example.invalid",role:"support"};
vi.mock("@/lib/admin/session",()=>({getAdminSession:async()=>staff}));
const test=it.skipIf(!process.env.DATABASE_URL);
beforeAll(async()=>{
  if(process.env.DATABASE_URL&&!(await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL")).rowCount)
    throw Error("Synthetic socket only");
});
const req=(path:string,body?:object,method="POST")=>new NextRequest("https://fixture.invalid/"+path,
  body?{method,body:JSON.stringify(body)}:{});
async function owner(){
  const id=randomUUID();
  await query("INSERT INTO users(id,email,full_name,referral_code,country_code) VALUES($1,$2,'Admin fixture',$3,'NG')",
    [id,id+"@example.invalid",id.slice(0,8)]);
  return id;
}

test("reviews a page, rejects a stale save and restores v13 as a new v15 without rewriting history",async()=>{
  const slug="review-"+randomUUID(),params={slug};
  await query("INSERT INTO content_pages(slug,title,published) VALUES($1,'Open an account',false)",[slug]);
  for(let i=2;i<=13;i++)await query("UPDATE content_pages SET updated_at=now() WHERE slug=$1",[slug]);
  const inspect=(v?:number)=>read(req("pages"+(v?"?revision="+v:"")),{params:Promise.resolve(params)});
  const put=(body:object)=>update(req("pages",body,"PUT"),{params:Promise.resolve(params)});
  staff.role="support";
  expect((await inspect()).status).toBe(403);
  expect((await put({})).status).toBe(403);
  staff.role="super_admin";
  expect((await (await inspect()).json()).page.revision).toBe(13);
  const edit={currentRevision:13,title:"Grow your business",subtitle:null,published:true,
    sections:["Hero","Benefits","FAQs"].map(heading=>({heading,label:"",body:"Plain text"}))};
  const saved=await Promise.all([put(edit),put(edit)]);
  expect(saved.map(x=>x.status).sort()).toEqual([200,409]);
  expect((await (await inspect(14)).json()).page.sections).toEqual(edit.sections);
  expect((await (await inspect(13)).json()).page.title).toBe("Open an account");
  const restore=await put({currentRevision:14,restoreRevision:13,title:"Ignore my client override"});
  expect((await restore.json()).page).toMatchObject({revision:15,title:"Open an account",published:false});
  expect((await (await inspect(14)).json()).page.title).toBe(edit.title);
  expect((await query("SELECT * FROM audit_log WHERE entity_id=$1 AND action='content_page_updated'",[slug])).rowCount).toBe(2);
  await expect(query("DELETE FROM admin_page_revisions WHERE slug=$1",[slug])).rejects.toThrow("append only");
});

test("keeps an open Nigerian case on v4 while only the next case uses v5",async()=>{
  staff.role="support";
  expect((await matrix()).status).toBe(403);
  staff.role="super_admin";
  const {rows:[original]}=await query("SELECT * FROM kyc_requirements WHERE country_code='NG' AND tier=2");
  const create=async()=> (await query("INSERT INTO identity_cases(user_id,generation,kind) VALUES($1,1,'mismatch') RETURNING id",[await owner()])).rows[0].id;
  const selected=async(id:string)=>(await query(`SELECT c.revision,r.method_groups FROM admin_case_checklists c
     JOIN admin_identity_rules r USING(requirement,revision) WHERE c.case_id=$1 AND c.tier=2`,[id])).rows[0];
  try{
    for(let i=original.revision;i<4;i++)await query("UPDATE kyc_requirements SET updated_at=now() WHERE id=$1",[original.id]);
    const prior=await create();
    const methodGroups=[["passport"],["proof_of_address"]];
    const replace=()=>change(req("kyc",{revision:4,countryCode:"NG",tier:2,methodGroups,label:"Identity and address"}));
    expect((await replace()).status).toBe(200);
    expect((await replace()).status).toBe(409);
    expect(await selected(prior)).toEqual({revision:4,method_groups:original.method_groups});
    expect(await selected(await create())).toEqual({revision:5,method_groups:methodGroups});
    const row=(await (await matrix()).json()).requirements.find((r:{id:string})=>r.id===original.id);
    expect(row.history).toContainEqual(expect.objectContaining({revision:4,open:1}));
    await expect(query("DELETE FROM admin_case_checklists WHERE case_id=$1",[prior])).rejects.toThrow("append only");
  }finally{
    await query("UPDATE kyc_requirements SET label=$2,method_groups=$3,active=$4 WHERE id=$1",
      [original.id,original.label,JSON.stringify(original.method_groups),original.active]);
  }
});

test("keeps accrued commissions separate from float and rejects a stale settlement after a rate change",async()=>{
  const user=await owner(),id=randomUUID(),params={id};
  const account=await getOrCreateAccount("user",user,"NGN","agent_float");
  const gateway=await getPlatformAccount("NGN","gateway");
  await postJournal({description:"Synthetic float",journalType:"adjustment",entries:[
    {accountId:gateway,currency:"NGN",amountMinor:-6000000},{accountId:account,currency:"NGN",amountMinor:6000000}]});
  await query("INSERT INTO agents(id,user_id,commission_rate,float_account_id) VALUES($1,$2,0.03,$3)",[id,user,account]);
  const add=async()=>{
    const txn=randomUUID();
    await query("INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor) VALUES($1,$2,$3,'data','delivered','NGN',100000)",[txn,user,txn]);
    await recordCommissionIfAgent(user,txn,100000,"NGN");
    await recordCommissionIfAgent(user,txn,100000,"NGN");
  };
  await add();
  expect((await query("SELECT 1 FROM agent_commissions WHERE agent_id=$1",[id])).rowCount).toBe(0);
  await query("UPDATE agents SET status='active',approved_at=now() WHERE id=$1",[id]);
  await add();
  await query("UPDATE agent_commissions SET created_at='2026-11-26 10:00:00+01',paid=true WHERE agent_id=$1",[id]);
  await query("UPDATE agents SET commission_rate=0.035 WHERE id=$1",[id]);
  const inspect=()=>review(req("commissions"),{params:Promise.resolve(params)});
  staff.role="support";expect((await inspect()).status).toBe(403);
  staff.role="super_admin";
  for(let i=0;i<11;i++)await add();
  await query("UPDATE agent_commissions SET created_at='2026-12-28 10:00:00+01' WHERE agent_id=$1 AND NOT paid",[id]);
  const stale=await (await inspect()).json();
  await add();
  await query("UPDATE agent_commissions SET created_at='2026-12-28 10:00:00+01' WHERE agent_id=$1 AND NOT paid",[id]);
  expect(stale.periods[0].orders).toBe(11);
  const pay=(key:string)=>release(req("commissions",{review:key}),{params:Promise.resolve(params)});
  expect((await pay(stale.review)).status).toBe(409);
  await query("UPDATE agents SET status='suspended' WHERE id=$1",[id]);
  expect(await isActiveAgent(user)).toBe(false);
  await add();
  const fresh=await (await inspect()).json();
  expect(fresh.periods).toEqual([
    {period:"2026-12",currency:"NGN",orders:12,paid:0,unpaid:42000},
    {period:"2026-11",currency:"NGN",orders:1,paid:3000,unpaid:0}]);
  expect(await getBalance(account)).toBe(6000000);
  expect((await pay(fresh.review)).status).toBe(200);
  expect((await pay(fresh.review)).status).toBe(409);
  expect(await getBalance(account)).toBe(6042000);
});

test("moves a support reply to waiting and reviews FAQ publication separately",async()=>{
  const originalId=staff.adminUserId,originalRole=staff.role;
  const customer=await owner(),author=randomUUID(),reviewer=randomUUID();
  for(const id of [author,reviewer]){
    await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'super_admin')",[id,id+"@example.invalid"]);
  }
  try{
    staff.adminUserId=author;staff.role="super_admin";
    const baseline=await getSupportStats();
    const {rows:tickets}=await query("INSERT INTO support_messages(user_id,subject,body) VALUES($1,'S-151','Test'),($1,'S-152','Test') RETURNING id",[customer]);
    expect(await getSupportStats()).toMatchObject({open:baseline.open+2,waitingOnCustomer:baseline.waitingOnCustomer});
    await addAdminReply(tickets[0].id,author,"Please send a reference",false);
    expect(await getSupportStats()).toMatchObject({open:baseline.open+1,waitingOnCustomer:baseline.waitingOnCustomer+1});
    const draft=await createFaq(req("api/admin/faqs",{category:"general",question:"Find a transfer reference",answer:"Open the test receipt."}));
    expect(draft.status).toBe(200);
    const params=await draft.json() as {id:string};
    const publish=()=>reviewFaq(req("api/admin/faqs/"+params.id,{published:true},"PATCH"),{params:Promise.resolve(params)});
    expect((await publish()).status).toBe(409);
    expect((await listPublishedFaqs()).some(row=>row.id===params.id)).toBe(false);
    staff.adminUserId=reviewer;staff.role="support";
    expect((await publish()).status).toBe(403);
    staff.role="super_admin";
    expect((await publish()).status).toBe(200);
    expect((await listPublishedFaqs()).some(row=>row.id===params.id)).toBe(true);
  }finally{
    staff.adminUserId=originalId;staff.role=originalRole;
  }
});

test("publishes the homepage and restores its earlier content as a new revision",async()=>{
 const {GET}=await import("@/app/api/public/homepage/route");
 const params={slug:"homepage"};
 staff.role="super_admin";
 const put=(body:object)=>update(req("pages",body,"PUT"),{params:Promise.resolve(params)});
 const initial={title:"Open an account",subtitle:null,published:true,sections:[]};
 expect((await put({...initial,currentRevision:0})).status).toBe(200);
 for(let n=1;n<13;n++)expect((await put({...initial,currentRevision:n})).status).toBe(200);
 const sections=["Benefits","FAQs"].map(heading=>({heading,label:"",body:"Sample"}));
 expect((await put({...initial,title:"Grow your business",sections,currentRevision:13})).status).toBe(200);
 expect((await (await GET()).json()).page).toMatchObject({title:"Grow your business",sections});
 expect((await put({currentRevision:13,restoreRevision:12})).status).toBe(409);
 expect((await (await put({currentRevision:14,restoreRevision:13})).json()).page.revision).toBe(15);
 expect((await (await GET()).json()).page.title).toBe(initial.title);
});
