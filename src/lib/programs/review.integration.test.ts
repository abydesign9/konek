import {randomUUID} from "node:crypto";
import {it,expect,vi} from "vitest";
import {NextRequest} from "next/server";
import {query} from "@/lib/db";
import {GET,POST} from "@/app/api/admin/program-applications/route";
import {GET as download} from "@/app/api/admin/program-applications/export/route";

const id=randomUUID();
const staff={role:"support",email:"reviewer@example.invalid",adminUserId:randomUUID()};
vi.mock("@/lib/admin/session",()=>({getAdminSession:async()=>staff}));
it.skipIf(!process.env.DATABASE_URL)("restricts applicant records and audits each successful decision exactly once",async()=>{
  const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND (inet_server_addr() IS NULL OR inet_server_addr()='127.0.0.1') AS ok");
  if(!db.ok)throw Error("Synthetic database only");
  await query("INSERT INTO program_applications (id,program,full_name,email) VALUES($1,'ambassador','Test','applicant@example.invalid')",[id]);
  const url="http://localhost/api/admin/program-applications?program=ambassador";
  const decide=(from:string,status:string)=>POST(new NextRequest(url,{method:"POST",body:JSON.stringify({id,from,status,reason:"Checked application"})}));
  try{
    expect((await GET(new NextRequest(url))).status).toBe(403);
    expect((await download(new NextRequest(url))).status).toBe(403);
    expect((await decide("new","reviewing")).status).toBe(403);
    staff.role="super_admin";
    expect((await GET(new NextRequest(url))).status).toBe(200);
    expect((await download(new NextRequest(url))).status).toBe(200);
    expect((await decide("new","accepted")).status).toBe(400);
    staff.email="applicant@example.invalid";
    expect((await decide("new","reviewing")).status).toBe(409);
    staff.email="reviewer@example.invalid";
    expect((await decide("new","reviewing")).status).toBe(200);
    const results=await Promise.all([decide("reviewing","accepted"),decide("reviewing","rejected")]);
    expect(results.map(r=>r.status).sort()).toEqual([200,409]);
    expect((await query("SELECT * FROM audit_log WHERE entity_id=$1 AND action='program_review'",[id])).rowCount).toBe(2);
  }finally{await query("DELETE FROM program_applications WHERE id=$1",[id]);}
});
