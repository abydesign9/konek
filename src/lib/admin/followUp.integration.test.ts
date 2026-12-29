import {it,expect,vi,beforeAll} from "vitest";
import {randomUUID} from "node:crypto";
import {NextRequest} from "next/server";
import {query} from "@/lib/db";
import {POST as review} from "@/app/api/admin/referrals/[id]/review/route";
import {POST as proof} from "@/app/api/admin/agents/[id]/address/route";
import {POST as approve} from "@/app/api/admin/agents/[id]/approve/route";
import {PATCH as patch} from "@/app/api/admin/agents/[id]/route";
import {GET as counts,POST as schedule} from "@/app/api/admin/notifications/rehearsals/route";

const staff={role:"support",adminUserId:randomUUID(),email:randomUUID()+"@example.invalid"};
vi.mock("@/lib/admin/session",()=>({getAdminSession:async()=>staff}));
const test=it.skipIf(!process.env.DATABASE_URL);
const req=(body:object)=>new NextRequest("https://fixture.invalid/admin",{method:"POST",body:JSON.stringify(body)});
beforeAll(async()=>{
 if(!process.env.DATABASE_URL)return;
 if(!(await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL")).rowCount)
  throw Error("Synthetic socket only");
 await query("INSERT INTO admin_users(id,email,role) VALUES($1,$2,'super_admin')",[staff.adminUserId,staff.email]);
});

test("requests address once and keeps membership pending until independently verified proof is linked",async()=>{
 const id=randomUUID(),params={id},user=randomUUID();
 await query("INSERT INTO users(id,email,full_name,kyc_tier,kyc_status,referral_code) VALUES($1,$2,'Agent applicant',2,'verified',$3)",
   [user,user+"@example.invalid",user.slice(0,8)]);
 await query("INSERT INTO agents(id,user_id) VALUES($1,$2)",[id,user]);
 const action=(action:string)=>proof(req({action}),{params:Promise.resolve(params)});
 staff.role="support";
 expect((await action("request")).status).toBe(403);
 staff.role="super_admin";
 vi.stubEnv("KONEK_PROVIDER_DISABLED","true");
 try{expect((await action("request")).status).toBe(503);}finally{vi.unstubAllEnvs();}
 const results=await Promise.all([action("request"),action("request")]);
 expect(results.map(r=>r.status).sort()).toEqual([200,409]);
 expect((await query("SELECT 1 FROM notifications WHERE user_id=$1 AND channel='in_app' AND title='Confirm your address'",[user])).rowCount).toBe(1);
 expect((await action("attach")).status).toBe(409);
 expect((await approve(req({}),{params:Promise.resolve(params)})).status).toBe(409);
 expect((await patch(req({status:"active"}),{params:Promise.resolve(params)})).status).toBe(409);
 await query(`INSERT INTO user_verifications(user_id,method,status,verified_at,expires_at,identity_generation)
  VALUES($1,'proof_of_address','verified',now(),now()+interval '60 days',1)`,[user]);
 expect((await action("attach")).status).toBe(409);
 await query("UPDATE user_verifications SET identity_generation=0,verified_at=now() WHERE user_id=$1",[user]);
 expect((await action("attach")).status).toBe(200);
 expect((await query("SELECT a.status FROM agents a JOIN agent_address_requests r ON a.id=r.agent WHERE a.id=$1 AND r.verification IS NOT NULL",[id])).rows[0].status).toBe("pending");
 await query("UPDATE user_verifications SET expires_at=now()-interval '1 minute' WHERE user_id=$1",[user]);
 expect((await approve(req({}),{params:Promise.resolve(params)})).status).toBe(409);
 await query("UPDATE user_verifications SET expires_at=now()+interval '60 days',verified_at=now() WHERE user_id=$1",[user]);
 expect((await action("attach")).status).toBe(200);
 expect((await approve(req({}),{params:Promise.resolve(params)})).status).toBe(200);
});

test("rechecks consent and budget at schedule and simulation, cancels once and never touches email delivery",async()=>{
 staff.role="support";expect((await counts()).status).toBe(403);
 staff.role="super_admin";
 vi.stubEnv("KONEK_PROGRAMME_REVOKED","true");
 try{expect((await counts()).status).toBe(503);expect((await schedule(req({action:"schedule"}))).status).toBe(503);}finally{vi.unstubAllEnvs();}
 const before=await (await counts()).json();
 const prefix=randomUUID();
 await query(`WITH sample AS (SELECT uuid_generate_v4() AS id,i FROM generate_series(1,800) i),
   members AS (INSERT INTO users(id,email,full_name,referral_code)
   SELECT id,$1::text||i||'@example.invalid','Returning customer',left(id::text,12) FROM sample RETURNING id),
   buyers AS (INSERT INTO transactions(user_id,idempotency_key,type,status,currency,amount_minor)
   SELECT id,'repeat-'||i,'data','delivered','NGN',100000 FROM members CROSS JOIN generate_series(1,2) i)
   INSERT INTO personal_access(user_id,residence,intended_use,adult_confirmed,terms_version,privacy_version,marketing_opt_in,recovery_hash)
   SELECT m.id,'NG','connectivity',true,'fixture','fixture',s.i>50,'unusable' FROM members m JOIN sample s USING(id)`,[prefix]);
 const current=await (await counts()).json();
 expect(current.total-before.total).toBe(800);
 expect(current.recipients-before.recipients).toBe(750);expect(current.excluded-before.excluded).toBe(50);
 const fee=2000,budget=current.recipients*fee;
 expect(budget-before.recipients*fee).toBe(1500000);
 const send=(action:string,id?:string)=>schedule(req({action,id}));
 const due=new Date(Date.now()+3600000).toISOString();
 const prepare=(limit=budget)=>schedule(req({action:"schedule",title:prefix,due,fee,budget:limit,key:current.key}));
 expect((await prepare(budget-1)).status).toBe(409);
 const cancelled=(await (await prepare()).json()).id;
 expect((await prepare()).status).toBe(409);
 expect((await send("simulate",cancelled)).status).toBe(409);
 expect((await send("cancel",cancelled)).status).toBe(200);
 expect((await send("simulate",cancelled)).status).toBe(409);
 const id=(await (await prepare()).json()).id;
 await query("UPDATE admin_email_rehearsals SET due=now()-interval '1 minute' WHERE id=$1",[id]);
 await query("INSERT INTO notification_preferences(user_id,email_enabled) SELECT id,false FROM users WHERE email=$1",[prefix+"800@example.invalid"]);
 expect((await send("simulate",id)).status).toBe(409);
 await query("UPDATE notification_preferences SET email_enabled=true WHERE user_id=(SELECT id FROM users WHERE email=$1)",[prefix+"800@example.invalid"]);
 const race=await Promise.all([send("simulate",id),send("simulate",id)]);
 expect(race.map(r=>r.status).sort()).toEqual([200,409]);
 expect((await query("SELECT 1 FROM notification_campaigns WHERE title=$1",[prefix])).rowCount).toBe(0);
 expect((await query("SELECT 1 FROM notifications n JOIN users u ON u.id=n.user_id WHERE u.email LIKE $1",[prefix+"%"])).rowCount).toBe(0);
});

for(const posted of [true,false])test("links one simulated refund adjustment to both histories only with an attributable sale and confirmed return · ledger "+posted,async()=>{
 const {getUserWalletAccount,getPlatformAccount}=await import("@/lib/ledger/accounts");
 const {getBalance}=await import("@/lib/ledger/balance");
 const {postJournal}=await import("@/lib/ledger/postJournal");
 vi.stubEnv("BUSINESS_BOOKS","true");
 try{
 const id=randomUUID(),buyer=randomUUID(),inviter=randomUUID(),sale=randomUUID(),code=id.slice(0,8);
 for(const user of [buyer,inviter])await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Sample',$3)",[user,user+"@example.invalid",user.slice(0,8)]);
 await query("INSERT INTO referral_codes(code,user_id) VALUES($1,$2)",[code,inviter]);
 await query("INSERT INTO referral_conversions(id,referral_code,referred_user_id,referrer_credit_minor,status) VALUES($1,$2,$3,50000,'paid')",[id,code,buyer]);
 await query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor)
    VALUES($1,$2,'qualifying','data','refunded','NGN',300000),
    (uuid_generate_v4(),$3,$4,'reward_credit','delivered','NGN',50000)`,[sale,buyer,inviter,"referral_credit:"+buyer]);
 const wallet=await getUserWalletAccount(inviter,"NGN");
 if(posted){
  const credit=(await query("SELECT id FROM transactions WHERE user_id=$1",[inviter])).rows[0].id;
  const {journalId}=await postJournal({txnId:credit,journalType:"reward",description:"Referral credit",entries:[
    {accountId:wallet,amountMinor:50000,currency:"NGN"},{accountId:await getPlatformAccount("NGN","expense"),amountMinor:-50000,currency:"NGN"}]});
  await query("UPDATE transactions SET journal_id=$2 WHERE id=$1",[credit,journalId]);
  expect(await getBalance(wallet)).toBe(50000);
 }
 const meta={role:"referrer",referredUserId:buyer};
 const source=(await query("INSERT INTO reward_events(user_id,kind,coins,credit_minor,meta) VALUES($1,'referral',0,50000,$2) RETURNING id",[inviter,meta])).rows[0].id;
 const preview=()=>review(req({action:"preview"}),{params:Promise.resolve({id})});
 staff.role="support";expect((await preview()).status).toBe(403);
 staff.role="super_admin";
 expect((await preview()).status).toBe(409);
 await query("UPDATE reward_events SET meta=$1 WHERE id=$2",[{...meta,qualifyingTransactionId:sale},source]);
 expect((await preview()).status).toBe(409);
 await query(`INSERT INTO confirmed_returns(txn_id,provider,provider_ref,event_ref,owner_id,currency,amount_minor,kind)
   VALUES($1,'fixture','test',$2,$3,'NGN',300000,'external_refund')`,[sale,randomUUID(),buyer]);
 const view=await (await preview()).json();
 expect(view).toMatchObject({sale,amount:"50000",simulatedOnly:true});
 const simulate=(amount:string)=>review(req({...view,amount,action:"simulate"}),{params:Promise.resolve({id})});
 expect((await simulate("70000")).status).toBe(409);
 const responses=await Promise.all([simulate("50000"),simulate("50000")]);
 const [first,second]=await Promise.all(responses.map(r=>r.json()));
 expect(await getBalance(wallet)).toBe(0);expect(first.adjustment).toBeTruthy();expect(first.adjustment).toBe(second.adjustment);
 const audit=await query("SELECT entity_id FROM audit_log WHERE action='referral_reversal_preview' AND detail->>'adjustment'=$1",[first.adjustment]);
 expect(audit.rows.map(x=>x.entity_id).sort()).toEqual([buyer,inviter].sort());
 expect((await query("SELECT credit_minor FROM reward_events WHERE id=$1",[source])).rows[0].credit_minor).toBe("50000");
 }finally{vi.unstubAllEnvs();}
});

test("locks exact naira order rates across revisions and keeps earnings during suspension",async()=>{
 const {recordCommissionIfAgent,previewCommissions}=await import("@/lib/agents/agentService");
 const id=randomUUID(),user=randomUUID(),params={id};
 await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Retailer',$3)",[user,user+"@example.invalid",user.slice(0,8)]);
 await query("INSERT INTO agents(id,user_id,status,approved_at) VALUES($1,$2,'active',now())",[id,user]);
 const rate=(revision:number,perOrder:number)=>patch(req({revision,perOrder}),{params:Promise.resolve(params)});
 const order=async(amount:number)=>{
  const txn=randomUUID();
  await query("INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor) VALUES($1,$2,$3,'data','delivered','NGN',$4)",[txn,user,txn,amount]);
  return ()=>recordCommissionIfAgent(user,txn,amount,"NGN");
 };
 staff.role="support";expect((await rate(0,1000)).status).toBe(403);
 staff.role="super_admin";
 for(const [i,n] of [1000,2000,3000].entries())expect((await rate(i,n)).status).toBe(200);
 const delayed=await order(90000);
 expect((await rate(3,3500)).status).toBe(200);
 expect((await rate(3,3600)).status).toBe(409);
 await delayed();
 for(let i=0;i<12;i++){const credit=await order(65000+i*9000);await credit();await credit();}
 await query("UPDATE agents SET status='suspended' WHERE id=$1",[id]);
 await (await order(98000))();
 const totals=await query("SELECT rate_revision, sum(amount_minor)::int AS amount FROM agent_commissions WHERE agent_id=$1 GROUP BY rate_revision ORDER BY 1",[id]);
 expect(totals.rows).toEqual([{rate_revision:3,amount:3000},{rate_revision:4,amount:42000}]);
 expect((await previewCommissions(id)).periods.reduce((n,r)=>n+r.unpaid,0)).toBe(45000);
 await expect(query("DELETE FROM agent_order_rates WHERE agent=$1",[id])).rejects.toThrow("append only");
});
