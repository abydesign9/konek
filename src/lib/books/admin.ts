import {withTransaction} from "@/lib/db";
import {allowed} from "@/lib/admin/governance";
import {check} from "./math";

export async function manageBooks(staff:string,company:string,change?:{plan:string;reason:string}){
  return withTransaction(async db=>{
    const actor=await allowed(db,staff);
    check(actor.user&&actor.grants.includes("books.manage")&&actor.grants.includes("business.approve"),"Access denied.",403);
    const business=(await db.query("SELECT owner_user_id FROM business_accounts WHERE id=$1 AND kyb_status='verified' FOR SHARE",[company])).rows[0];
    check(business,"Verified business required.",404);
    const membership=await db.query("SELECT 1 FROM business_team_members WHERE business_account_id=$1 AND user_id=$2 AND status='active' FOR SHARE",[company,actor.user]);
    check(business.owner_user_id!==actor.user&&!membership.rowCount,"Use an independent reviewer.",403);
    if(change)await db.query("INSERT INTO business_books.config(company) VALUES($1) ON CONFLICT DO NOTHING",[company]);
    const current=(await db.query("SELECT plan,paused_by FROM business_books.config WHERE company=$1 FOR UPDATE",[company])).rows[0];
    const before=current?.plan??"standard";
    if(!change)return {plan:before};
    const {plan,reason}=change;
    check(typeof reason==="string"&&reason.trim().length>=8&&reason.length<=180,"Give a reason in 8 to 180 characters.");
    check(["standard","read_only"].includes(plan)&&before!==plan,"Refresh the current access status.",409);
    check(current.paused_by!==staff,"A different administrator must restore access.",403);
    await db.query("UPDATE business_books.config SET plan=$2,paused_by=$3 WHERE company=$1",[company,plan,plan==="standard"?null:staff]);
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'books_access','business_account',$2,$3)",[staff,company,{before,plan,reason:reason.trim()}]);
    return {plan};
  });
}
