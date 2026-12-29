import {afterEach,beforeAll,describe,expect,it,vi} from "vitest";
import {randomUUID,createHash} from "node:crypto";
import {query} from "@/lib/db";
import {verifyOtp} from "./otp";
import {admitDelivery} from "./challengeBudget";
import {Throttled} from "@/lib/budget";
import {POST} from "@/app/api/auth/otp/request/route";
import {NextRequest} from "next/server";
import {smsSender} from "@/lib/sms";
vi.mock("@/lib/sms",()=>({smsSender:{sendOtp:vi.fn(async()=>({vendorRef:"fixture"}))}}));
describe.skipIf(!process.env.DATABASE_URL)("challenge integrity",()=>{
 beforeAll(async()=>{
  if(!(await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AND current_setting('listen_addresses')=''")).rowCount)throw Error("Lab only");
 });
 afterEach(()=>vi.unstubAllEnvs());
 it("only consumes the latest login code once and ignores another purpose",async()=>{
  const phone="+000000000101";
  const add=(purpose:string,code:string,age:number)=>query(`INSERT INTO otp_codes(phone,code_hash,purpose,expires_at,created_at)
   VALUES($1,$2,$3,now()+interval '10 minutes',now()-$4*interval '1 minute')`,
    [phone,createHash("sha256").update(code).digest("hex"),purpose,age]);
  await add("login","111111",3);await add("login","222222",2);await add("signup","333333",1);
  expect(await verifyOtp(phone,"333333")).toBe(false);
  const attempts=await Promise.all([verifyOtp(phone,"222222"),verifyOtp(phone,"222222")]);
  expect(attempts.filter(Boolean)).toHaveLength(1);
  expect(await verifyOtp(phone,"111111")).toBe(false);
  expect((await query("SELECT 1 FROM otp_codes WHERE phone=$1 AND consumed_at IS NOT NULL",[phone])).rowCount).toBe(1);
 });
 it("shares normalised destination quota and denies excess before delivery",async()=>{
  vi.stubEnv("SESSION_SECRET",randomUUID());
  await admitDelivery("Account@example.invalid");
  await expect(admitDelivery(" account@example.invalid ")).rejects.toBeInstanceOf(Throttled);
  const send=()=>POST(new NextRequest("https://fixture.invalid",{method:"POST",body:JSON.stringify({phone:"+000000000102"})}));
  const replies=await Promise.all([send(),send()]);
  expect(replies.map(r=>r.status).sort()).toEqual([200,429]);
  expect(smsSender.sendOtp).toHaveBeenCalledTimes(1);
  vi.stubEnv("SESSION_SECRET","");
  expect((await send()).status).toBe(503);
  expect(smsSender.sendOtp).toHaveBeenCalledTimes(1);
 });
});
