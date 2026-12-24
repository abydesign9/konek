import { query, withTransaction } from "@/lib/db";
import { requireProgramme } from "@/lib/security/programmes";

export type Kind = "mismatch" | "appeal" | "lost_key";
export class CaseConflict extends Error {}
export async function openCase(userId:string,kind:Kind,generation?:number) {
  requireProgramme();
  return withTransaction(async c=>{
    const row=(await c.query(`SELECT identity_generation,identity_state(users) AS state
      FROM users WHERE id=$1 AND status='active' FOR UPDATE`,[userId])).rows[0];
    if (!row || (kind==="appeal" && row.state!=="rejected") ||
        (kind==="mismatch" && (generation!==row.identity_generation || !["none","verified","renewing","manual_review"].includes(row.state)))) throw new CaseConflict();
    const result=await c.query(`INSERT INTO identity_cases(user_id,generation,kind) VALUES ($1,$2,$3)
      ON CONFLICT(user_id,generation,kind) DO NOTHING RETURNING id`,[userId,row.identity_generation,kind]);
    if (!result.rowCount) return false;
    if (kind==="mismatch") await c.query("UPDATE users SET kyc_status='manual_review' WHERE id=$1",[userId]);
    await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'case_opened','identity_case',$2,$3)",[userId,result.rows[0].id,{kind}]);
    return true;
  });
}

export async function customerCases(userId:string) {
  requireProgramme();
  return (await query(`SELECT c.id,c.kind,c.state,c.question,c.version FROM identity_cases c
    JOIN users u ON u.id=c.user_id AND u.identity_generation=c.generation
    WHERE c.user_id=$1 ORDER BY c.created_at DESC`,[userId])).rows;
}

export async function caseQueue(admin:string) {
  requireProgramme();
  return (await query(`SELECT c.id,c.kind,c.state,c.question,c.answer,c.version,c.proposer=$1 AS proposed
    FROM identity_cases c JOIN users u ON u.id=c.user_id AND c.generation=u.identity_generation
    JOIN admin_users a ON a.id=$1 AND a.active AND lower(a.email)<>lower(u.email)
    JOIN admin_role_permissions p ON p.role_name=a.role AND p.permission_key='kyc.review'
    WHERE c.state IN ('submitted','answered','second_review') ORDER BY c.updated_at LIMIT 100`,[admin])).rows;
}

export async function advanceCase(actor:string,id:string,version:number,action:string,choice?:string) {
  requireProgramme();
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) || !Number.isSafeInteger(version)) throw new CaseConflict();
  return withTransaction(async c=>{
    const row=(await c.query(`SELECT x.*,u.email,identity_state(u) AS decision FROM identity_cases x
      JOIN users u ON u.id=x.user_id AND u.identity_generation=x.generation AND u.status='active'
      WHERE x.id=$1 AND x.version=$2 FOR UPDATE OF u,x`,[id,version])).rows[0];
    if (!row) throw new CaseConflict();
    let state:string;
    if (action==="answer") {
      if (row.user_id!==actor || row.state!=="information" || !choice ||
          !["name_changed","spelling","different_document","need_help"].includes(choice)) throw new CaseConflict();
      row.answer=choice;
      state="answered";
    } else {
      const reviewer=await c.query(`SELECT 1 FROM admin_users a JOIN admin_role_permissions p ON p.role_name=a.role
        WHERE a.id=$1 AND a.active AND p.permission_key='kyc.review' AND lower(a.email)<>lower($2)
        FOR SHARE OF a,p`,[actor,row.email]);
      if (!reviewer.rowCount) throw new CaseConflict();
      const ready=["submitted","answered"].includes(row.state);
      if (action==="escalate" && ready && row.kind==="lost_key") state="escalated";
      else if (row.kind==="lost_key") throw new CaseConflict();
      else if (action==="ask" && ready && choice && ["legal_name","document","other"].includes(choice)) {
        row.question=choice;
        row.answer=null;
        state="information";
      } else if (action==="uphold" && ready) state="upheld";
      else if (action==="propose" && row.state==="answered" && row.answer!=="need_help") {
        row.proposer=actor;
        state="second_review";
      } else if (action==="recheck" && row.state==="second_review" && row.proposer!==actor &&
        row.decision===(row.kind==="appeal"?"rejected":"manual_review")) {
        // Two reviewers may authorize a fresh check, never a product grant.
        const first=await c.query(`SELECT 1 FROM admin_users a JOIN admin_role_permissions p ON p.role_name=a.role
          WHERE a.id=$1 AND a.active AND p.permission_key='kyc.review' AND lower(a.email)<>lower($2)
          FOR SHARE OF a,p`,[row.proposer,row.email]);
        if (!first.rowCount) throw new CaseConflict();
        const flags=await c.query("SELECT 1 FROM risk_flags WHERE user_id=$1 AND NOT resolved AND flag IN ('duplicate_photo','kyc_fraud')",[row.user_id]);
        if (flags.rowCount) throw new CaseConflict();
        await c.query("UPDATE user_verifications SET status='expired',updated_at=now() WHERE user_id=$1 AND status='rejected'",[row.user_id]);
        await c.query("UPDATE users SET kyc_status='expired',kyc_tier=0,identity_valid_until=now() WHERE id=$1",[row.user_id]);
        state="recheck";
      } else throw new CaseConflict();
    }
    await c.query(`UPDATE identity_cases SET state=$2,question=$3,answer=$4,proposer=$5,
      version=version+1,updated_at=now() WHERE id=$1`,[id,state,row.question,row.answer,row.proposer]);
    await c.query("INSERT INTO audit_log(actor,action,entity,entity_id,detail) VALUES ($1,'case_transition','identity_case',$2,$3)",[actor,id,{state,version,choice:action==="ask" || action==="answer" ? choice : undefined}]);
    return state;
  });
}
