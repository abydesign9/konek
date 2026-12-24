import type { Pool } from "pg";
import { query } from "@/lib/db";
import { ForbiddenRoleError } from "./teamService";

export async function financialAccess(business:string,actor:string,action:"fund"|"distribute"|"pay",client?:Pick<Pool,"query">) {
  const run:typeof query=client ? (sql,args)=>client.query(sql,args) : query;
  const {rows}=await run(`SELECT b.owner_user_id FROM business_accounts b JOIN users u ON u.id=$2
    JOIN users owner ON owner.id=b.owner_user_id
    WHERE b.id=$1 AND b.kyb_status='verified' AND u.status='active' AND owner.status='active' AND identity_tier(u)>=1 AND identity_tier(owner)>=1 FOR SHARE OF b,u,owner`,[business,actor]);
  const owner=rows[0]?.owner_user_id;
  if (!actor || !owner) throw new ForbiddenRoleError(action,"inactive");
  if (owner === actor) return owner as string;
  const member=await run("SELECT role FROM business_team_members WHERE business_account_id=$1 AND user_id=$2 AND status='active' FOR SHARE",[business,actor]);
  const allowed=action==="fund"?[]:action==="pay"?["admin","finance"]:["admin","finance","hr"];
  if (member.rows.length!==1 || !allowed.includes(member.rows[0].role)) throw new ForbiddenRoleError(action,"unauthorized");
  return owner as string;
}
