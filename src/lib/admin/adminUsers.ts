import { query, withTransaction } from "@/lib/db";
import { logAudit } from "@/lib/audit";

export interface AdminUser {
  id: string;
  email: string;
  fullName: string | null;
  role: string;
  active: boolean;
}

function allowlistedEmails(): string[] {
  return (process.env.ADMIN_ALLOWLIST_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function findActiveAdminByEmail(email: string): Promise<AdminUser | null> {
  const normalized = email.trim().toLowerCase();
  const { rows } = await query<{ id: string; email: string; full_name: string | null; role: string; active: boolean }>(
    `SELECT id, email, full_name, role, active FROM admin_users WHERE email = $1`,
    [normalized]
  );
  const row = rows[0];
  if (row && row.active) {
    return { id: row.id, email: row.email, fullName: row.full_name, role: row.role, active: row.active };
  }
  if (row && !row.active) return null;

  // Bootstrap: the very first login from an ADMIN_ALLOWLIST_EMAILS address
  // auto-provisions a super_admin row, so there's a way in before any
  // admin_users rows exist. Every login after that must match an existing
  // active row.
  const { rows: countRows } = await query<{ count: string }>(`SELECT count(*) FROM admin_users`);
  const noAdminsYet = Number(countRows[0].count) === 0;
  if (noAdminsYet && allowlistedEmails().includes(normalized)) {
    const { rows: created } = await query<{ id: string }>(
      `INSERT INTO admin_users (email, role) VALUES ($1, 'super_admin') RETURNING id`,
      [normalized]
    );
    await logAudit(created[0].id, "admin_bootstrapped", "admin_user", created[0].id);
    return { id: created[0].id, email: normalized, fullName: null, role: "super_admin", active: true };
  }

  return null;
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  const { rows } = await query<{ id: string; email: string; full_name: string | null; role: string; active: boolean }>(
    `SELECT id, email, full_name, role, active FROM admin_users ORDER BY created_at DESC`
  );
  return rows.map((r) => ({ id: r.id, email: r.email, fullName: r.full_name, role: r.role, active: r.active }));
}

export async function inviteAdminUser(email: string, role: string, actorId: string): Promise<{ id: string }> {
  const { rows } = await query<{ id: string }>(
    `INSERT INTO admin_users (email, role) VALUES ($1, $2) RETURNING id`,
    [email.trim().toLowerCase(), role]
  );
  await logAudit(actorId, "admin_user_invited", "admin_user", rows[0].id, { email, role });
  return { id: rows[0].id };
}

// Named risk control from the spec: deactivation is explicit and logged,
// never a silent delete — admin_users rows are never removed.
export const staffReasons=["Access review","End of assignment","Role change","Security incident"];
export async function deactivateAdminUser(id:string,actorId:string,reason:string) {
  if(!staffReasons.includes(reason)||id===actorId)return false;
  return withTransaction(async db=>{
    const permitted=await db.query(`SELECT 1 FROM admin_users a JOIN admin_role_permissions p ON p.role_name=a.role
      WHERE a.id=$1 AND a.active AND p.permission_key='admin_users.manage' FOR SHARE OF a,p`,[actorId]);
    if(!permitted.rowCount)return false;
    const target=(await db.query("SELECT id,role FROM admin_users WHERE id::text=$1 AND active FOR UPDATE",[id])).rows[0];
    if(!target)return false;
    const sessions=await db.query("SELECT id FROM admin_sessions WHERE admin_id=$1 AND revoked_at IS NULL AND expires_at>now() FOR UPDATE",[id]);
    // The existing database trigger revokes all sessions for a deactivated member.
    await db.query("UPDATE admin_users SET active=false,deactivated_at=now() WHERE id=$1",[id]);
    const cases=await db.query(`UPDATE assisted.cases SET officer=NULL,revision=revision+1,updated_at=now()
      WHERE officer=$1 AND stage NOT IN ('Completed','Cancelled','Rejected','Refunded') RETURNING id`,[id]);
    const tickets=await db.query(`UPDATE assisted.tickets SET officer=NULL WHERE officer=$1
      AND status NOT IN ('Resolved','Closed') RETURNING number`,[id]);
    const queue=await db.query(`UPDATE ops_cases SET owner=NULL,state='open',version=version+1
      WHERE owner=$1 AND state NOT IN ('closed','resolved') RETURNING id`,[id]);
    const after={active:false,reason,role:target.role,sessions:sessions.rowCount,applications:cases.rows.map(x=>x.id),
      tickets:tickets.rows.map(x=>x.number),cases:queue.rows.map(x=>x.id)};
    await db.query(`INSERT INTO ops_history(actor,area,subject,action,reason,before_value,after_value)
      VALUES($1,'controls',$2,'suspend_staff',$3,$4,$5)`,[actorId,id,reason,{active:true,role:target.role},after]);
    await db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,detail)
      VALUES($1,'admin_user_deactivated','admin_user',$2,$3)`,[actorId,id,{...after,previous:"Active"}]);
    return true;
  });
}

export class InvalidRoleError extends Error {
  constructor(role: string) {
    super(`'${role}' is not a valid role`);
    this.name = "InvalidRoleError";
  }
}

export async function isValidRole(role: string): Promise<boolean> {
  const { rows } = await query<{ name: string }>(`SELECT name FROM admin_roles WHERE name = $1`, [role]);
  return rows.length > 0;
}

export async function changeAdminUserRole(id: string, role: string, actorId: string): Promise<void> {
  if (!(await isValidRole(role))) throw new InvalidRoleError(role);
  await query(`UPDATE admin_users SET role = $2 WHERE id = $1`, [id, role]);
  await logAudit(actorId, "admin_user_role_changed", "admin_user", id, { role });
}

// Read an allowlisted projection. Never serialise underlying before/after JSON.
export async function suspensionHistory(){
 return (await query<{id:string;actor:string;subject:string;created_at:Date;reason:string;scope:string;previous:string;current:string}>(`
  SELECT id,'…'||right(actor::text,6) AS actor,'…'||right(subject::text,6) AS subject,created_at,
    CASE WHEN reason=ANY($1::text[]) THEN reason ELSE 'Restricted reason' END AS reason,
    CASE WHEN before_value->>'role' ~ '^[a-z_]{2,40}$' THEN before_value->>'role' ELSE 'Staff account' END AS scope,
    CASE WHEN before_value->>'active'='true' THEN 'Active' ELSE 'Unknown' END AS previous,
    CASE WHEN after_value->>'active'='false' THEN 'Suspended' ELSE 'Unknown' END AS current
  FROM ops_history WHERE area='controls' AND action='suspend_staff' ORDER BY created_at DESC,id DESC LIMIT 50`,[staffReasons])).rows;
}
