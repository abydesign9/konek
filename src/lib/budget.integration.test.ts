import {createHmac,randomUUID} from "node:crypto";
import {describe,it,expect,vi,afterEach} from "vitest";
import {consume,Throttled,refusal,Capacity,boundedText,BodyLimit} from "./budget";
import {query} from "./db";
describe.skipIf(!process.env.DATABASE_URL)("shared admission",()=>{
 afterEach(()=>vi.unstubAllEnvs());
 it("shares budgets, rolls back partial claims and refills using database time",async()=>{
  const {rowCount}=await query("SELECT 1 WHERE current_database()='konek_synthetic' AND current_user='konek_fixture' AND inet_server_addr() IS NULL AND current_setting('listen_addresses')=''");
  if(!rowCount)throw Error("Synthetic socket fixture only");
  const secret=randomUUID();
  vi.stubEnv("SESSION_SECRET",secret);
  const subject=randomUUID();
  const run=()=>consume(["actor",subject,3,60000]);
  const attempts=await Promise.allSettled(Array.from({length:6},run));
  expect(attempts.filter(x=>x.status==="fulfilled")).toHaveLength(3);
  for(const x of attempts)if(x.status==="rejected"){
   expect(x.reason).toBeInstanceOf(Throttled);
   expect(refusal(x.reason).status).toBe(429);
   expect(Number(refusal(x.reason).headers.get("retry-after"))).toBeGreaterThan(0);
  }
  await expect(consume(["tenant",subject,1,60000],["actor",subject,3,60000])).rejects.toThrow(Throttled);
  await consume(["tenant",subject,1,60000]);
  const id=createHmac("sha256",secret).update(JSON.stringify(["budget-v1","actor",subject])).digest("hex");
  await query("UPDATE request_buckets SET updated_ms=updated_ms-60000 WHERE digest=$1",[id]);
  await run();
  vi.stubEnv("SESSION_SECRET","");
  await expect(run()).rejects.toThrow(Capacity);
  expect(refusal(new Capacity()).status).toBe(503);
 });
 it("counts streamed UTF-8 bytes without trusting a missing length",async()=>{
  const r=new Request("https://fixture.invalid",{method:"POST",body:"₦₦"});
  await expect(boundedText(r,5)).rejects.toThrow(BodyLimit);
 });
});
