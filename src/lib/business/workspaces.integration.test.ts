import {randomUUID} from "node:crypto";
import {describe,it,expect,beforeAll} from "vitest";
import {query} from "@/lib/db";
import {changeMemberRole,getMembership,inviteMember,removeMember,requireVerifiedBusiness} from "./teamService";
import {acceptInvitation,declineInvitation,listWorkspaces} from "./workspaces";

describe.skipIf(!process.env.DATABASE_URL)("workspace boundaries",()=>{
  const owner=randomUUID(),staff=randomUUID(),other=randomUUID(),a=randomUUID(),b=randomUUID();
  const phone="+234"+String(parseInt(staff.slice(0,8),16)).padStart(10,"0");
  beforeAll(async()=>{
    for (const id of [owner,staff,other]) await query(`INSERT INTO users(id,email,phone,full_name,kyc_status,kyc_tier,referral_code)
      VALUES ($1,$2,$3,'Fixture','verified',1,$4)`,[id,id+"@example.invalid",id===staff?phone:null,id.slice(0,8)]);
    for(const [id,actor] of [[a,owner],[b,staff]]) await query("INSERT INTO business_accounts(id,owner_user_id,legal_name,business_type,kyb_status) VALUES ($1,$2,'Fixture','sme','verified')",[id,actor]);
  });
  it("withholds pending USD instructions until issuance and leaves balances untouched",async()=>{
    const {listBusinessVirtualAccounts,createBusinessDollarAccount}=await import("./businessAccountService");
    const {getBusinessWalletAccount}=await import("@/lib/ledger/accounts");
    const {getBalance}=await import("@/lib/ledger/balance");
    const {getBusinessBalances}=await import("./businessWallet");
    const accountCount=async()=>Number((await query("SELECT count(*) FROM ledger_accounts WHERE owner_type='business' AND owner_id=$1",[a])).rows[0].count);
    const existing=await accountCount();
    expect(await getBusinessBalances(a)).toHaveLength(4);
    expect(await accountCount()).toBe(existing);
    const wallet=await getBusinessWalletAccount(a,"USD"),before=await getBalance(wallet);
    await query(`INSERT INTO business_virtual_accounts(business_account_id,provider,provider_ref,currency,account_number,routing_number,status)
      VALUES($1,'fixture',$2,'USD','123456','987654','pending')`,[a,randomUUID()]);
    expect(await listBusinessVirtualAccounts(a)).toMatchObject([{status:"pending",account_number:"",routing_number:null}]);
    await expect(createBusinessDollarAccount(a,owner)).rejects.toThrow();
    await query("UPDATE business_virtual_accounts SET status='active' WHERE business_account_id=$1",[a]);
    expect(await listBusinessVirtualAccounts(a)).toMatchObject([{status:"active",account_number:"123456"}]);
    expect(await getBalance(wallet)).toBe(before);
  });
  it("requires explicit acceptance and never switches an invalid choice to the owned company",async()=>{
    const {memberId}=await inviteMember(a,owner,phone,"finance");
    const pending=(await listWorkspaces(staff)).find(c=>c.id===a)!;
    expect(pending.invitation).toBeTruthy();
    expect(await getMembership(staff,a)).toBeNull();
    expect(await acceptInvitation(other,pending.invitation!,"finance")).toBeNull();
    expect(await acceptInvitation(staff,pending.invitation!,"admin")).toBeNull();
    const outcomes=await Promise.all([1,2].map(()=>acceptInvitation(staff,pending.invitation!,"finance")));
    expect(outcomes.filter(Boolean)).toEqual([a]);
    expect(await getMembership(staff)).toBeNull();
    expect(await getMembership(staff,b)).toMatchObject({role:"owner",businessAccountId:b});
    expect(await getMembership(staff,a)).toMatchObject({role:"finance",businessAccountId:a});
    expect(await getMembership(other,a)).toBeNull();
    expect(await getMembership(staff,"bad")).toBeNull();
    expect(await changeMemberRole(a,owner,memberId,"viewer")).toBe(true);
    expect(await getMembership(staff,a)).toBeNull();
    const changed=(await listWorkspaces(staff)).find(c=>c.id===a)!.invitation!;
    expect(await acceptInvitation(staff,changed,"finance")).toBeNull();
    expect(await acceptInvitation(staff,changed,"viewer")).toBe(a);
    await query("INSERT INTO sessions(user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '1 day'),($1,$3,now()+interval '1 day'),($4,$5,now()+interval '1 day')",
      [staff,randomUUID(),randomUUID(),owner,randomUUID()]);
    await removeMember(a,owner,memberId);
    expect((await query("SELECT 1 FROM sessions WHERE user_id=$1",[staff])).rowCount).toBe(0);
    expect((await query("SELECT 1 FROM sessions WHERE user_id=$1",[owner])).rowCount).toBe(1);
    expect((await requireVerifiedBusiness(staff,a)).ok).toBe(false);
    expect(await acceptInvitation(staff,pending.invitation!,"finance")).toBeNull();
  });
  it("expires and rotates a reissued invitation",async()=>{
    const {memberId}=await inviteMember(a,owner,phone,"viewer");
    const id=(await listWorkspaces(staff)).find(c=>c.id===a)!.invitation!;
    await query("UPDATE business_team_members SET invite_expires_at=now()-interval '1 second' WHERE id=$1",[memberId]);
    expect(await acceptInvitation(staff,id,"viewer")).toBeNull();
    expect((await listWorkspaces(staff)).some(c=>c.id===a)).toBe(false);
    await inviteMember(a,owner,phone,"viewer");
    expect((await listWorkspaces(staff)).find(c=>c.id===a)!.invitation).not.toBe(id);
    expect(await acceptInvitation(staff,id,"viewer")).toBeNull();
  });
  it("only lets the invited user decline a current role once and audits it",async()=>{
    await inviteMember(a,owner,phone,"viewer");
    const invitation=(await listWorkspaces(staff)).find(c=>c.id===a)!.invitation!;
    expect(await declineInvitation(other,invitation,"viewer")).toBeNull();
    expect(await declineInvitation(staff,invitation,"finance")).toBeNull();
    expect(await declineInvitation(staff,invitation,"viewer")).toBe(a);
    expect(await acceptInvitation(staff,invitation,"viewer")).toBeNull();
    expect(await declineInvitation(staff,invitation,"viewer")).toBeNull();
    expect((await listWorkspaces(staff)).some(c=>c.id===a)).toBe(false);
    expect((await query("SELECT 1 FROM audit_log WHERE actor=$1 AND action='business_invite_declined'",[staff])).rowCount).toBe(1);
  });
  it("isolates posted business wallet movements by company, currency and period",async()=>{
    const {walletStatement}=await import("./walletStatement");
    const {getPlatformAccount,getBusinessWalletAccount}=await import("@/lib/ledger/accounts");
    const {postJournal}=await import("@/lib/ledger/postJournal");
    const wallet=await getBusinessWalletAccount(b,"NGN");
    const gateway=await getPlatformAccount("NGN","gateway");
    const {journalId}=await postJournal({description:"Statement fixture",journalType:"funding",entries:[
      {accountId:wallet,currency:"NGN",amountMinor:12345},{accountId:gateway,currency:"NGN",amountMinor:-12345}]});
    const day=(offset:number)=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
    const period={currency:"NGN",from:day(-1),to:day(0)};
    const report=await walletStatement(b,period);
    expect(report?.entries).toEqual([expect.objectContaining({amount:"12345",balance:"12345",reference:journalId})]);
    expect((await walletStatement(a,period))?.entries).toEqual([]);
    expect((await walletStatement(b,{...period,currency:"USD"}))?.entries).toEqual([]);
    expect(await walletStatement(b,{currency:"NGN",from:day(1),to:day(2)})).toMatchObject({opening:"12345",closing:"12345",entries:[]});
  });
});
