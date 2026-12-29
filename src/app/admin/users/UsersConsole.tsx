"use client";

import {scheduleRead} from "@/lib/scheduleRead";
import {useAdminAccess} from "@/components/AdminAccess";
import { useEffect, useState } from "react";
import { Card, Grid, PageHeader } from "@/components/adminUi";

interface AdminUserRow {
  id: string;
  email: string;
  role: string;
  active: boolean;
}

interface Role {
  name: string;
  description: string | null;
}

interface PermissionType {
  key: string;
  label: string;
}

interface Permission {
  key: string;
  type_key: string;
  label: string;
}

export function UsersConsole() {
  const access=useAdminAccess(),manageStaff=access.grants.includes("admin_users.manage"),manageRoles=access.grants.includes("roles.manage");
  const [filter,setFilter]=useState("");
  const [status,setStatus]=useState("All");
  const [failure,setFailure]=useState("");
  const [loaded,setLoaded]=useState(false);
  const [admins, setAdmins] = useState<AdminUserRow[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissionTypes, setPermissionTypes] = useState<PermissionType[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [matrix, setMatrix] = useState<Record<string, string[]>>({});
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [savingRole, setSavingRole] = useState<string | null>(null);

  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("support");
  const [inviting, setInviting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const visible=admins.filter(a=>(status==="All"||a.active===(status==="Active"))&&
    [a.email,a.role.replaceAll("_"," "),a.id.slice(-6)].join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
  function loadAdmins() {
    setLoaded(false);
    setFailure("");
    fetch("/api/admin/admin-users")
      .then((res) => res.json())
      .then(data=>{if(!Array.isArray(data.admins))throw Error();setAdmins(data.admins);setLoaded(true);})
      .catch(()=>{setAdmins([]);setFailure("Unable to load staff accounts.");});
  }

  function loadRoles() {
    fetch("/api/admin/roles")
      .then((res) => res.json())
      .then((data) => {
        if(!Array.isArray(data.roles))throw Error();
        setRoles(data.roles);
        setPermissionTypes(data.permissionTypes ?? []);
        setPermissions(data.permissions ?? []);
        setMatrix(data.matrix ?? {});
      }).catch(()=>setFailure("Unable to load roles. Refresh to try again."));
  }

  useEffect(()=>scheduleRead(()=>{
    if(manageStaff)loadAdmins();
    if(manageStaff||manageRoles)loadRoles();
  }), [manageStaff,manageRoles]);

  async function invite() {
    if (!newEmail.trim()) return;
    setInviting(true);
    setMessage(null);
    const res = await fetch("/api/admin/admin-users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: newEmail, role: newRole }),
    });
    setInviting(false);
    const body = await res.json().catch(() => ({}));
    setMessage(res.ok ? "Admin added" : body.error ?? "Failed");
    if (res.ok) {
      setNewEmail("");
      loadAdmins();
    }
  }

  async function deactivate(id: string) {
    const reasons=["Access review","End of assignment","Role change","Security incident"];
    const answer=window.prompt("Revoke sessions and return pending assignments to the queue? Enter a reason number.\n"+reasons.map((r,i)=>(i+1)+". "+r).join("\n"));
    if(!answer)return;
    if(!/^[1-4]$/.test(answer)){window.alert("Choose a listed reason.");return;}
    const result=await fetch(`/api/admin/admin-users/${id}/deactivate`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reason:reasons[Number(answer)-1]})});
    if(!result.ok){window.alert("Unable to suspend this account. Refresh and check permissions.");return;}
    loadAdmins();
  }

  async function changeRole(id: string, role: string) {
    const res = await fetch(`/api/admin/admin-users/${id}/role`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (res.ok) loadAdmins();else setMessage("Role not changed. Check your permissions and try again.");
  }

  function togglePermission(role: string, key: string) {
    setMatrix((m) => {
      const current = m[role] ?? [];
      const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
      return { ...m, [role]: next };
    });
    setDirty((d) => ({ ...d, [role]: true }));
  }

  async function saveRole(role: string) {
    setSavingRole(role);
    try {
    const res=await fetch(`/api/admin/roles/${role}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ permissionKeys: matrix[role] ?? [] }),
    });
    if(!res.ok)throw Error();
    setDirty((d) => ({ ...d, [role]: false }));
    }catch{window.alert("Role changes were not confirmed. Review the permissions before retrying.");}
    finally{setSavingRole(null);}
  }

  return (
    <>
      <div className="rv-control-head"><PageHeader title="Access & roles" description="Manage staff accounts, role assignments and permissions." />
      {manageStaff&&<a className="rv-ctl primary" href="#invite">Invite staff</a>}</div>
      <nav className="rv-links mb-5" aria-label="Access tools">
        {manageRoles&&<a href="#matrix">Role matrix</a>}
        {manageRoles&&access.role==="super_admin"&&<a href="/admin/audit?scope=Staff">Audit log</a>}
        {access.grants.some(g=>["programs.review","kyc.review","business.approve","agents.manage"].includes(g))&&<a href="/admin/approvals">Approval queue</a>}
      </nav>
      {failure&&<p className="rv-surface mb-5" role="alert">{failure} <button className="rv-ctl" onClick={()=>window.location.reload()}>Refresh</button></p>}
      {manageStaff&&loaded&&<div className="rv-access-stats">{["All","Active","Suspended"].map(s=>
        <button type="button" key={s} aria-pressed={status===s} onClick={()=>setStatus(s)}>
          {s==="All"?"Staff":s}<strong>{admins.filter(a=>s==="All"||a.active===(s==="Active")).length}</strong><small>View records →</small>
        </button>)}</div>}

      <Grid>
        {manageStaff&&<div className="col-span-1 lg:col-span-12">
          <Card title="Staff and grants">
            <input className="rv-filter mb-4" type="search" aria-label="Search staff" placeholder="Search staff email, role or reference" value={filter} onChange={e=>setFilter(e.target.value)}/>
            <div className="mb-4 grid grid-cols-1 divide-y">
              {visible.map((a) => (
                <div key={a.id} className="rv-person">
                  <span aria-hidden="true">{a.email.slice(0,2).toUpperCase()}</span>
                  <div className="min-w-0">
                    <p className="break-all text-sm text-indigo">{a.email}</p>
                    <p className="text-xs text-text-secondary">#{a.id.slice(-6)} · {a.active ? "Active" : "Suspended"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select aria-label={"Role for "+a.email}
                      value={a.role}
                      onChange={(e) => changeRole(a.id, e.target.value)}
                      disabled={!a.active}
                      className="rounded-lg border border-border-soft px-2 py-1.5 text-xs disabled:opacity-50"
                    >
                      {roles.map((r) => (
                        <option key={r.name} value={r.name}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    {a.active && (
                      <button onClick={() => deactivate(a.id)} className="text-xs font-semibold text-red-600 underline">
                        Deactivate
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {!loaded&&!failure&&<p role="status">Loading staff…</p>}
              {loaded&&!visible.length&&<p>No matching staff.</p>}
            </div>
            <div id="invite" className="scroll-mt-24 flex flex-col gap-2 border-t border-border-soft pt-4 sm:flex-row">
              <input
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="new-admin@raviion.app"
                className="w-full rounded-lg border border-border-soft px-3 py-2 text-sm sm:flex-1"
              />
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label="Role for invited staff member" value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="rounded-lg border border-border-soft px-2 py-2 text-sm"
                >
                  {roles.map((r) => (
                    <option key={r.name} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={invite}
                  disabled={inviting}
                  className="shrink-0 min-h-11 rounded-xl bg-indigo px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Invite
                </button>
              </div>
            </div>
            {message && <p className="mt-2 text-xs text-text-secondary">{message}</p>}
          </Card>
        </div>}

        {manageRoles&&<h2 id="matrix" className="col-span-full mt-4 scroll-mt-24">Role matrix</h2>}
        {manageRoles&&roles.map((role) => (
          <div key={role.name} className="col-span-1 lg:col-span-4">
            <Card
              title={role.name.replace(/_/g, " ")}
              description={role.description ?? undefined}
              className="capitalize h-full"
              action={
                dirty[role.name] && (
                  <button
                    onClick={() => saveRole(role.name)}
                    disabled={savingRole!==null}
                    className="shrink-0 text-xs font-semibold text-raviion-green underline disabled:opacity-50 normal-case"
                  >
                    {savingRole === role.name ? "Saving…" : "Save changes"}
                  </button>
                )
              }
            >
              <div className="normal-case">
                {permissionTypes.map((type) => {
                  const typePermissions = permissions.filter((p) => p.type_key === type.key);
                  if (typePermissions.length === 0) return null;
                  return (
                    <div key={type.key} className="mb-3 last:mb-0">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
                        {type.label}
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {typePermissions.map((p) => (
                          <label key={p.key} className="flex items-center gap-2 text-sm text-indigo">
                            <input
                              type="checkbox"
                              disabled={savingRole!==null} checked={(matrix[role.name] ?? []).includes(p.key)}
                              onChange={() => togglePermission(role.name, p.key)}
                              className="rounded border-border-soft"
                            />
                            {p.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        ))}
      </Grid>
    </>
  );
}
