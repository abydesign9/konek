import {query,withTransaction} from "@/lib/db";
import {TEAM_ROLES} from "./teamService";

export async function listWorkspaces(userId:string) {
  const {rows}=await query<{id:string;name:string;role:string;status:string;invitation:string|null;expires:string|null}>(`
    SELECT b.id,CASE WHEN b.management_only THEN b.brand_name ELSE b.legal_name END AS name,
      CASE WHEN b.management_only AND b.kyb_status='pending' THEN 'personal name' ELSE b.kyb_status END AS status,
      CASE WHEN b.owner_user_id=$1 THEN 'owner' ELSE m.role END AS role,
      CASE WHEN m.status='invited' THEN m.invitation_id END AS invitation,
      CASE WHEN m.status='invited' THEN m.invite_expires_at END AS expires
    FROM business_accounts b JOIN users owner ON owner.id=b.owner_user_id
    JOIN users u ON u.id=$1 AND u.status='active'
    LEFT JOIN business_team_members m ON m.business_account_id=b.id AND m.user_id=u.id AND b.owner_user_id<>u.id
    WHERE b.owner_user_id=u.id OR (owner.status='active' AND b.kyb_status='verified'
      AND m.role=ANY($2::text[]) AND (m.status='active' OR
        (m.status='invited' AND m.invitation_id IS NOT NULL AND m.invite_expires_at>now())))
    ORDER BY b.legal_name,b.id`,[userId,TEAM_ROLES]);
  return rows;
}

// A signed-in recipient must explicitly accept the exact role and invitation.
// Reissuing the invitation rotates its ID, even if the role stays the same.
export async function acceptInvitation(userId:string,invitation:string,role:string) {
  if (!TEAM_ROLES.some(r=>r===role) || typeof invitation!=="string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(invitation)) return null;
  return withTransaction(async client=>{
    const {rows:[member]}=await client.query(`UPDATE business_team_members m
      SET status='active',accepted_at=now(),invitation_id=NULL,invite_expires_at=NULL
      FROM business_accounts b JOIN users owner ON owner.id=b.owner_user_id JOIN users u ON u.id=$1
      WHERE m.business_account_id=b.id AND m.user_id=u.id AND m.invitation_id=$2 AND m.role=$3
        AND m.status='invited' AND m.invite_expires_at>clock_timestamp()
        AND b.kyb_status='verified' AND owner.status='active' AND u.status='active' AND identity_tier(u)>=1
        AND u.kyc_status='verified' AND (m.invited_by=b.owner_user_id OR EXISTS
          (SELECT 1 FROM business_team_members a JOIN users ua ON ua.id=a.user_id AND ua.status='active'
           WHERE a.business_account_id=b.id AND a.user_id=m.invited_by AND a.role='admin' AND a.status='active'))
      RETURNING m.id,m.business_account_id`,[userId,invitation,role]);
    if (!member) return null;
    await client.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
      VALUES ($1,'business_invite_accepted','business_team_member',$2,$3)`,[userId,member.id,{businessId:member.business_account_id,role}]);
    return member.business_account_id as string;
  });
}

// Declining must never deactivate a member or consume a reissued invitation.
export async function declineInvitation(userId:string,invitation:string,role:string) {
  if (!TEAM_ROLES.some(r=>r===role) || typeof invitation!=="string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(invitation)) return null;
  return withTransaction(async client=>{
    const {rows:[member]}=await client.query(`UPDATE business_team_members m
      SET status='removed',removed_at=now(),invitation_id=NULL,invite_expires_at=NULL
      FROM users u WHERE u.id=$1 AND u.status='active' AND m.user_id=u.id
        AND m.invitation_id=$2 AND m.role=$3 AND m.status='invited'
        AND m.invite_expires_at>clock_timestamp()
      RETURNING m.id,m.business_account_id`,[userId,invitation,role]);
    if (!member) return null;
    await client.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
      VALUES ($1,'business_invite_declined','business_team_member',$2,$3)`,[userId,member.id,{businessId:member.business_account_id,role}]);
    return member.business_account_id as string;
  });
}
