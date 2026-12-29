import {syntheticBooks} from "./synthetic";
import {catalogue,decideOffer} from "./trialTerms";
import {withTransaction} from "@/lib/db";
import {allowed} from "@/lib/admin/governance";
import {check} from "./math";

export async function manageBooks(staff:string,company:string,change?:{plan:string;reason:string;offer?:unknown}){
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
    if(!change){
      const summary=(await db.query(`SELECT
        (SELECT count(*)::int FROM business_team_members WHERE business_account_id=$1 AND status='active') AS members,
        (SELECT count(*)::int FROM business_books.units WHERE company=$1 AND NOT archived) AS units,
        (SELECT count(*)::int FROM business_books.documents WHERE company=$1 AND disputed) AS disputes,
        (SELECT count(*)::int FROM business_books.documents WHERE company=$1 AND kind='invoice' AND state='issued') AS invoices,
        (SELECT count(*)::int FROM business_books.payment_plans WHERE company=$1 AND state='pending') AS pending,
        (SELECT count(*)::int FROM business_books.payment_plans WHERE company=$1 AND state='failed') AS failed,
        (SELECT count(*)::int FROM business_books.transfers WHERE company=$1 AND state IN ('pending','failed')) AS test_rows,
        (SELECT count(*)::int FROM (SELECT DISTINCT ON (line) status FROM business_books.exceptions WHERE company=$1 ORDER BY line,version DESC) e
          WHERE status='Requires investigation') AS investigations`,[company])).rows[0];
      await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'books_overview','business_account',$2,$3)",[staff,company,{scope:"counts"}]);
      return {plan:before,summary,catalogue:await syntheticBooks(db)?await catalogue(db,company,true):undefined};
    }
    const {plan,reason}=change;
    check(typeof reason==="string"&&reason.trim().length>=8&&reason.length<=180,"Give a reason in 8 to 180 characters.");
    if(plan==="offer"){
      await decideOffer(db,company,staff,change.offer,reason.trim());
      return {plan:before,catalogue:await catalogue(db,company,true)};
    }
    check(["standard","read_only"].includes(plan)&&before!==plan,"Refresh the current access status.",409);
    check(current.paused_by!==staff,"A different administrator must restore access.",403);
    await db.query("UPDATE business_books.config SET plan=$2,paused_by=$3 WHERE company=$1",[company,plan,plan==="standard"?null:staff]);
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES($1,'books_access','business_account',$2,$3)",[staff,company,{before,plan,reason:reason.trim()}]);
    return {plan};
  });
}
