import {randomUUID} from "node:crypto";
import {NextRequest} from "next/server";
import {expect,it,vi} from "vitest";
import {query} from "@/lib/db";
import {createSession,clearSession} from "@/lib/auth/session";
import {getUserWalletAccount,getPlatformAccount} from "@/lib/ledger/accounts";
import {postJournal} from "@/lib/ledger/postJournal";
import {GET} from "@/app/api/wallet/statement/route";
import {personalBalances} from "./personalBalances";

const jar=new Map<string,string>();
vi.mock("next/headers",()=>({
  headers:()=>new Headers({"x-ravion-portal":"personal"}),
  cookies:()=>({
    set:(key:string,value:string)=>jar.set(key,value),
    get:(key:string)=>({value:jar.get(key)}),
    delete:(key:string)=>jar.delete(key)
  })
}));

it.skipIf(!process.env.DATABASE_URL)("limits posted records to an active Personal session and its own wallet",async()=>{
  const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok");
  expect(db.ok).toBe(true);
  vi.stubEnv("SESSION_SECRET",randomUUID());
  const [a,b,restricted,dual,business]=Array.from({length:5},()=>randomUUID());
  const read=(params="")=>GET(new NextRequest("https://fixture.invalid/api/wallet/statement?"+params));
  try {
    for(const id of [a,b,restricted,dual,business]){
      await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Fixture',$3)",[id,id+"@example.invalid",id.slice(0,8)]);
      await query("INSERT INTO raviion_personal.portal_accounts(user_id,product) VALUES($1,$2)",[id,[dual,business].includes(id)?"business":"personal"]);
    }
    await query("INSERT INTO raviion_personal.legacy_personal_access(user_id) VALUES($1)",[dual]);
    expect(await personalBalances(a)).toEqual([]);
    const wallet=await getUserWalletAccount(a,"NGN");
    const gateway=await getPlatformAccount("NGN","gateway");
    const {journalId}=await postJournal({description:"Synthetic posting",journalType:"funding",entries:[
      {accountId:gateway,currency:"NGN",amountMinor:-12345},
      {accountId:wallet,currency:"NGN",amountMinor:12345}
    ]});
    expect((await read()).status).toBe(401);
    await createSession(a);
    expect(await (await read("owner="+b)).text()).toContain(journalId);
    expect(await (await read("currency=NGN")).text()).toContain("Closing,,NGN,,,123.45");
    expect(await (await read("to=2000-01-01")).text()).not.toContain(journalId);
    expect((await read("currency=XYZ")).status).toBe(400);
    await createSession(b);
    expect(await (await read("owner="+a)).text()).not.toContain(journalId);
    await query("UPDATE sessions SET expires_at=now()-interval '1 minute' WHERE user_id=$1",[b]);
    expect((await read()).status).toBe(401);
    await createSession(restricted);
    await query("UPDATE users SET status='suspended' WHERE id=$1",[restricted]);
    expect((await read()).status).toBe(401);
    await createSession(business,{business:true});
    await clearSession();
    expect((await read()).status).toBe(401);
    await createSession(business);
    expect((await read()).status).toBe(401);
    await createSession(dual);
    expect((await read()).status).toBe(200);
    await query("DELETE FROM raviion_personal.legacy_personal_access WHERE user_id=$1",[dual]);
    expect((await read()).status).toBe(401);
  } finally {
    jar.clear();
    vi.unstubAllEnvs();
  }
});

it.skipIf(!process.env.DATABASE_URL)("keeps legacy Business activity separate and never silently cuts off an export",async()=>{
  const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AS ok");
  expect(db.ok).toBe(true);
  vi.stubEnv("SESSION_SECRET",randomUUID());
  const owner=randomUUID(), company=randomUUID(), hidden=randomUUID();
  const read=(params:string)=>GET(new NextRequest("https://fixture.invalid/api/wallet/statement?"+params));
  try {
    await query("INSERT INTO users(id,email,full_name,referral_code) VALUES($1,$2,'Dual fixture',$3)",[owner,owner+"@example.invalid",owner.slice(0,8)]);
    await query("INSERT INTO raviion_personal.portal_accounts(user_id,product) VALUES($1,'business')",[owner]);
    await query("INSERT INTO raviion_personal.legacy_personal_access(user_id) VALUES($1)",[owner]);
    await createSession(owner);
    await query(`INSERT INTO transactions(id,user_id,idempotency_key,type,status,currency,amount_minor,recipient)
      VALUES($1,$2,'business','fund_wallet','initiated','NGN',500,jsonb_build_object('businessAccountId',$3::text))`,[hidden,owner,company]);
    await query(`INSERT INTO transactions(user_id,idempotency_key,type,status,currency,amount_minor,created_at)
      SELECT $1,n::text,'fund_wallet','initiated','NGN',100,
        CASE WHEN n=1 THEN '2025-01-31 23:59:59.999999+00'::timestamptz ELSE '2025-02-01 00:00:00+00'::timestamptz END
      FROM generate_series(1,5001) n`,[owner]);
    expect((await read("view=activity")).status).toBe(422);
    const jan=await (await read("view=activity&from=2025-01-31&to=2025-01-31")).text();
    expect(jan.split("\r\n")).toHaveLength(2);
    const feb=await (await read("view=activity&from=2025-02-01")).text();
    expect(feb.split("\r\n")).toHaveLength(5001);
    expect(feb).not.toContain(hidden);
    expect(await (await read("currency=NGN")).text()).toContain("No wallet");
    const wallet=await getUserWalletAccount(owner,"NGN");
    const gateway=await getPlatformAccount("NGN","gateway");
    for(const [amount,journalType] of [[500,"funding"],[-200,"reservation"],[200,"release"]] as const){
      await postJournal({description:"Statement fixture",journalType,entries:[
        {accountId:gateway,currency:"NGN",amountMinor:-amount},
        {accountId:wallet,currency:"NGN",amountMinor:amount}
      ]});
    }
    const csv=await (await read("currency=NGN")).text();
    expect(csv).toContain("Closing,,NGN,,,5.00");
    expect(csv).toContain("NGN,,2.00,3.00");
    expect(csv).not.toContain(hidden);
  } finally {
    jar.clear();
    vi.unstubAllEnvs();
  }
});
