import {withTransaction} from "@/lib/db";
import {access,gate,type Scope} from "./access";
import {ensure} from "./rules";
export async function agent(s:Scope,id:string){
 return withTransaction(async c=>{
  ensure((await access(c,s)).role==="owner");
  await gate(c,s.company,"education_agents");
  ensure(process.env.KONEK_AGENT_CONTRACT_FIXTURE==="true"&&process.env.KONEK_AGENT_DEMAND_FIXTURE==="true");
  await c.query(`INSERT INTO commerce_agent_access(company,obligation) SELECT $1,id FROM education_obligations WHERE id::text=$2 ON CONFLICT DO NOTHING`,[s.company,id]);
  const row=(await c.query(`SELECT EXISTS(SELECT 1 FROM education_shares WHERE obligation=a.obligation AND state='allocated') AS allocation_recorded
   FROM commerce_agent_access a WHERE a.company=$1 AND a.obligation::text=$2 AND a.state='approved' AND a.expires>now() FOR SHARE`,[s.company,id])).rows[0];
  return row?{...row,path:"/education"}:{pending:true};
 });
}
