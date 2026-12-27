import {randomUUID} from "node:crypto";
import {it,expect,vi} from "vitest";
import {query} from "@/lib/db";
import {personal,updatePersonal} from "./personal";
import {POST} from "@/app/api/settings/personal/route";

const id=randomUUID();
vi.mock("@/lib/auth/session",()=>({getSessionUserId:async()=>id}));
it.skipIf(!process.env.DATABASE_URL)("keeps settings separate, validates edits and refuses stale writes",async()=>{
  const {rows:[db]}=await query("SELECT current_database()='konek_synthetic' AND current_user='konek_fixture' AND (inet_server_addr() IS NULL OR inet_server_addr()='127.0.0.1') AS ok");
  if(!db.ok)throw Error("Synthetic database only");
  await query("INSERT INTO users(id,email,referral_code) VALUES($1,$2,$3)",[id,id+"@example.invalid",id.slice(0,8)]);
  try{
    const post=(account:string)=>POST(new Request("http://localhost/api/settings/personal",{method:"POST",body:JSON.stringify({account,key:"currency",value:"GBP",revision:0})}));
    expect((await post(randomUUID())).status).toBe(409);
    expect((await post(id)).status).toBe(200);
    expect((await post(id)).status).toBe(409);
    expect(await updatePersonal(id,"budget",-2,0)).toBeUndefined();
    expect(await updatePersonal(id,"budget",10001,0)).toBe(1);
    expect(await updatePersonal(id,"goal",{name:"Trip",target:100,saved:50},0)).toBe(1);
    expect(await updatePersonal(id,"layout",{order:["plan","plan"],hidden:[]},0)).toBeUndefined();
    expect(await updatePersonal(id,"goal",null,1)).toBe(2);
    expect(await personal(id)).toMatchObject({goal:{value:null},budget:{value:10001},currency:{value:"GBP"}});
    expect(await personal(randomUUID())).toEqual({});
  }finally{await query("DELETE FROM users WHERE id=$1",[id]);}
});
