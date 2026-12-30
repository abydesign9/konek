"use client";
import {Unavailable} from "./Unavailable";
import {useAssisted,useBooks} from "@/components/BooksFlag";
import { businessFetch } from "@/lib/business/scopedFetch";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BusinessShell } from "@/components/BusinessShell";
import { AVATAR_PRESETS, parseAvatar, emojiValue } from "@/lib/avatars";

interface Business {
  id: string;
  legal_name: string;
  business_type: string;
  kyb_status: string;
  notify_failed_distributions: boolean;
  notify_low_balance: boolean;
  low_balance_threshold_minor: string;
  brand_emoji: string | null;
}

interface TeamMember {
  status:string;
  id: string;
  phone: string;
  full_name: string | null;
  role: string;
}

const TEAM_ROLES = ["admin", "finance", "hr", "marketing", "viewer", "preparer", "approver", "finance_viewer"];

const KYB_LABEL: Record<string, { label: string; className: string }> = {
  verified: { label: "Verified", className: "bg-raviion-green/15 text-raviion-green" },
  pending: { label: "Pending review", className: "bg-gold/15 text-gold" },
  rejected: { label: "Needs attention", className: "bg-red-100 text-red-600" },
};

function ComingSoonRow({ label, sub }: { label: string; sub: string }) {
  return (
    <details className="rounded-2xl bg-white">
      <summary className="cursor-pointer px-5 py-4 text-sm font-semibold text-indigo">
        {label} · Coming soon
        <span className="block text-xs font-normal text-text-secondary">{sub}</span>
      </summary>
      <Unavailable label={label}/>
    </details>
  );
}

function LinkRow({ href, label, sub }: { href: string; label: string; sub: string }) {
  return (
    <Link href={href} className="raviion-tile flex items-center justify-between rounded-2xl bg-white px-5 py-3.5">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-indigo">{label}</span>
        <span className="block text-xs text-text-secondary">{sub}</span>
      </span>
      <span className="shrink-0 text-indigo/30">→</span>
    </Link>
  );
}

export function SettingsClient() {
  const books=useBooks(),registration=useAssisted();
  const [business, setBusiness] = useState<Business | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [filter,setFilter]=useState("");
  const [teamState,setTeamState]=useState("Loading members…");
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [inviting,setInviting]=useState(false);
  const [reviewInvite,showInvite]=useState(false);
  const [invitePhone, setInvitePhone] = useState("");
  const [inviteRole, setInviteRole] = useState("viewer");
  const [teamMsg, setTeamMsg] = useState<string | null>(null);
  const [threshold, setThreshold] = useState("");
  const [prefMsg, setPrefMsg] = useState<string | null>(null);

  const visibleTeam=team.filter(m=>[m.full_name,m.phone,m.role,m.status].join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
  function load() {
    businessFetch("/api/business/me")
      .then((r) => r.json())
      .then((d) => {
        setBusiness(d.business);
        setRole(d.role);
        if (d.business?.low_balance_threshold_minor != null) {
          setThreshold((Number(d.business.low_balance_threshold_minor) / 100).toString());
        }
      });
    businessFetch("/api/business/team")
      .then((r) => r.json())
      .then(d=>{if(!Array.isArray(d.team))throw Error();setTeam(d.team);setTeamState("");})
      .catch(()=>{setTeam([]);setTeamState("Unable to load members.");});
  }
  useEffect(load, []);

  const canManageTeam = role === "owner" || role === "admin";

  const availableRoles=TEAM_ROLES.filter(r=>role==="owner"||!["preparer","approver","finance_viewer"].includes(r));
  async function invite() {
    if(!canManageTeam||inviting||!reviewInvite||!availableRoles.includes(inviteRole))return;
    setInviting(true);
    setTeamMsg(null);
    const res = await businessFetch("/api/business/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: invitePhone, role: inviteRole }),
    }).catch(()=>null);
    setInviting(false);showInvite(false);
    if(!res){setTeamMsg("Unable to confirm invitation. Check the team list before retrying.");return;}
    const data = await res.json().catch(() => ({}));
    setTeamMsg(res.ok ? "Invitation sent. It expires in 48 hours." : data.error ?? "Failed");
    if (res.ok) {
      setInvitePhone("");
      load();
    }
  }

  const [review,selectMember]=useState<{member:TeamMember;target?:string;remove?:boolean}>();
  const [changing,setChanging]=useState(false);
  async function confirmChange(){
    if(!review||changing||!canManageTeam)return;
    const {member,remove,target}=review;
    if(!remove&&(!target||!availableRoles.includes(target)||target===member.role))return;
    setChanging(true);
    setTeamMsg(null);
    const response=await businessFetch("/api/business/team/"+member.id,remove?{method:"DELETE"}:{
      method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({role:target})
    }).catch(()=>null);
    setTeamMsg(response?.ok?(remove?"Access removed.":"Role offered. Awaiting acceptance."):"Could not confirm this change. Check the member’s current access before trying again.");
    setChanging(false);
    selectMember(undefined);
    load();
  }

  async function updatePrefs(patch: Record<string, unknown>) {
    setPrefMsg(null);
    const res = await businessFetch("/api/business/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    setPrefMsg(res.ok ? "Saved" : "Could not save");
    load();
  }

  const kyb = business ? KYB_LABEL[business.kyb_status] ?? { label: business.kyb_status, className: "bg-hover-tint text-indigo/60" } : null;
  const brand = parseAvatar(business?.brand_emoji ? emojiValue(business.brand_emoji) : null);

  return (
    <BusinessShell businessName={business?.legal_name}>
      <div className="mx-auto max-w-4xl">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-indigo sm:text-3xl">Settings</h1>
        <section id="verification" className="my-5 scroll-mt-24 rounded-2xl border border-indigo/10 bg-white p-6">
          <div className="flex flex-wrap justify-between gap-3"><h2 className="text-lg font-bold">Business verification</h2>
          {kyb&&<span className={kyb.className}>{kyb.label}</span>}</div>
          <p className="my-3 text-sm">Choose which identity you want to verify. Each review has a separate status.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {registration&&<Link className="rv-verify" href="/business/registration"><strong>Registered business</strong>
            <p className="my-3 text-sm">Review company details, CAC documents and requests for corrections.</p><b className="text-indigo">Business verification →</b></Link>}
            <Link className="rv-verify" href="/kyc"><strong>Individual identity</strong><p className="my-3 text-sm">Open your personal account to review identity requirements, upload ID and follow up on a decision.</p><b className="text-indigo">Personal verification →</b></Link>
          </div>
        </section>
        <p className="mt-1 text-sm text-text-secondary">Company details, verification, team, notifications and branding.</p>

        <nav className="rv-actions my-5" aria-label="Settings sections">
          <a className="rv-ctl" href="#company">Company</a><a className="rv-ctl" href="#team">Team access</a>
          {canManageTeam&&<><a className="rv-ctl" href="#notifications">Notifications</a><a className="rv-ctl" href="#branding">Branding</a></>}
          {books&&<a className="rv-ctl" href="/business/books?view=Organisation">Branches &amp; departments</a>}
          <a className="rv-ctl" href="/business/security">Security</a>
        </nav>
        <section id="company" className="mt-6 scroll-mt-24">
          <h2 className="mb-3">Company</h2>
          <div className="raviion-card-shadow flex items-center gap-4 rounded-2xl bg-white p-5">
            {brand && (
              <span
                style={{ background: brand.bg }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl"
              >
                {brand.emoji}
              </span>
            )}
            <div className="flex-1 min-w-0 break-words">
              <p className="font-heading text-base font-bold text-indigo">{business?.legal_name}</p>
              <p className="mt-1 text-sm capitalize text-text-secondary">{business?.business_type?.replaceAll("_", " ")}</p>
              {role&&<small>Your role · {role.replaceAll("_"," ")}</small>}
              {registration&&<Link className="block text-sm mt-2 font-semibold" href="/business/registration">Registration documents →</Link>}
            </div>
            {kyb && <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${kyb.className}`}>KYB: {kyb.label}</span>}
          </div>
        </section>

        <section id="team" className="mt-6 scroll-mt-24">
          <div className="rv-control-head"><div><h2>Team access</h2><p>Workspace access is separate from employment.</p></div>
          <a className="rv-ctl" href="/business/security#activity">Activity history →</a></div>
          <div className="raviion-card-shadow rounded-2xl bg-white p-5">
            <div className="mb-4 flex flex-col gap-2">
              <input className="rv-filter" type="search" placeholder="Find a member, role or status" aria-label="Filter team members" value={filter} onChange={e=>setFilter(e.target.value)}/>
              {teamState&&<div role="status">{teamState} {teamState.startsWith("Unable")&&<button className="rv-ctl" onClick={load}>Retry</button>}</div>}
              {team.length>0&&!visibleTeam.length&&<p>No matching members.</p>}
              {!teamState && team.length === 0 && <p className="text-sm text-text-secondary">Just you so far.</p>}
              {visibleTeam.map((m) => (
                <div key={m.id} className="rv-person">
                  <span aria-hidden="true">{(m.full_name||"Team member").split(/ +/).slice(0,2).map(t=>t[0]).join("").toUpperCase()}</span>
                  <div className="min-w-0">
                    <button type="button" className="block max-w-full truncate text-sm font-medium text-indigo underline" disabled={changing}
                      onClick={()=>selectMember({member:m})}>{m.full_name ?? m.phone}</button>
                    <p className="truncate text-xs text-text-secondary">{m.phone}{m.status==="invited"?" · Awaiting acceptance":""}</p>
                  </div>
                  {canManageTeam ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        aria-label={"Role for "+(m.full_name||m.phone)} disabled={changing||m.status==="invited"} value={m.role}
                        onChange={(e) => selectMember({member:m,target:e.target.value})}
                        className="rounded-lg border border-border-soft px-2 py-1.5 text-xs capitalize"
                      >
                        {TEAM_ROLES.filter(r=>r===m.role||availableRoles.includes(r)).map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                      <button disabled={changing} onClick={() => selectMember({member:m,remove:true})} className="text-xs font-semibold text-red-600 hover:underline">
                        Remove
                      </button>
                    </div>
                  ) : (
                    <span className="shrink-0 text-xs capitalize text-text-secondary">{m.role}</span>
                  )}
                </div>
              ))}
            </div>
            {teamMsg && <p role="status" className="mt-2 text-sm text-text-secondary">{teamMsg}</p>}
            {review&&<section aria-label="Member access" className="my-3 rounded-xl bg-slate-50 p-4 text-sm text-indigo">
              <h3 className="font-semibold">{review.remove?"Remove workspace access?":review.target?"Review role change":"Member access"}</h3>
              <p className="my-2 break-words">{review.member.full_name} · {review.member.phone}</p>
              <p>{business?.legal_name} · {review.member.role.replaceAll("_"," ")} · {review.member.status}</p>
              {review.remove&&<p className="my-3">This ends access to this workspace and cancels any outstanding invitation. To restore access, send a new invitation.</p>}
              {review.target&&<p className="my-3">New role · {review.target.replaceAll("_"," ")}. Access pauses and outstanding distribution permissions are cancelled. The member has 48 hours to accept.</p>}
              <div className="rv-actions mt-3">
                <button className="rv-ctl" disabled={changing} onClick={()=>selectMember(undefined)}>{review.remove||review.target?"Cancel":"Close"}</button>
                {canManageTeam&&(review.remove||review.target)&&<button className="rv-ctl primary" disabled={changing} onClick={confirmChange}>{changing?"Checking…":review.remove?"Confirm removal":"Offer new role"}</button>}
              </div>
            </section>}
            {canManageTeam && business && (reviewInvite?<section aria-label="Review invitation" className="rounded-xl bg-slate-50 p-4 text-sm text-indigo">
              <h3 className="font-semibold">Review invitation</h3>
              <p className="my-2 break-words">{business?.legal_name} · {invitePhone}</p>
              <p>Role · {inviteRole.replaceAll("_"," ")}</p>
              <p className="my-3">This invitation expires in 48 hours. Check the number and access level before sending.</p>
              <div className="rv-actions">
                <button className="rv-ctl" disabled={inviting} onClick={()=>showInvite(false)}>Edit invitation</button>
                <button className="rv-ctl primary" disabled={inviting||!availableRoles.includes(inviteRole)} onClick={invite}>{inviting?"Sending…":"Send invitation"}</button>
              </div>
            </section>:<div className="flex flex-col gap-2 sm:flex-row">
                <input
                  aria-label="Teammate phone" type="tel" value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  placeholder="+2348012345678"
                  className="w-full rounded-xl border border-border-soft px-3 py-2.5 text-sm sm:flex-1"
                />
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Invitation role" value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="flex-1 rounded-xl border border-border-soft px-2 py-2.5 text-sm capitalize sm:flex-none"
                  >
                    {availableRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <button onClick={()=>{
                    if(!/^\+\d{7,15}$/.test(invitePhone.trim()))return setTeamMsg("Use a phone number with its country code, starting with +.");
                    setInvitePhone(invitePhone.trim());setTeamMsg(null);showInvite(true);
                  }} className="rv-ctl primary">
                    Review invitation
                  </button>
                </div>
              </div>
            )}

          </div>
        </section>

        {canManageTeam && (
          <section id="notifications" className="mt-6 scroll-mt-24">
            <h2 className="mb-3">Notifications</h2>
            <div className="raviion-card-shadow flex flex-col gap-4 rounded-2xl bg-white p-5">
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm text-indigo">Alert me when a distribution has failures</span>
                <input
                  type="checkbox"
                  checked={business?.notify_failed_distributions ?? true}
                  onChange={(e) => updatePrefs({ notifyFailedDistributions: e.target.checked })}
                  className="h-5 w-5 accent-raviion-green"
                />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm text-indigo">Alert me when the business balance is low</span>
                <input
                  type="checkbox"
                  checked={business?.notify_low_balance ?? true}
                  onChange={(e) => updatePrefs({ notifyLowBalance: e.target.checked })}
                  className="h-5 w-5 accent-raviion-green"
                />
              </label>
              <div className="flex items-center gap-2">
                <span className="flex-1 text-sm text-indigo">Low balance threshold (₦)</span>
                <input
                  aria-label="Low balance threshold in naira" value={threshold}
                  onChange={(e) => setThreshold(e.target.value.replace(/[^\d.]/g, ""))}
                  onBlur={() => threshold && updatePrefs({ lowBalanceThresholdMinor: Math.round(Number(threshold) * 100) })}
                  className="w-28 rounded-lg border border-border-soft px-2 py-1.5 text-sm"
                />
              </div>
              {prefMsg && <p className="text-xs text-text-secondary">{prefMsg}</p>}
            </div>
          </section>
        )}

        {canManageTeam && (
          <section id="branding" className="mt-6 scroll-mt-24">
            <h2 className="mb-3">Branding</h2>
            <div className="raviion-card-shadow rounded-2xl bg-white p-5">
              <p className="mb-3 text-sm text-text-secondary">Choose an icon for this workspace.</p>
              {books&&role==="owner"&&<div className="rv-actions mb-5">
                <Link className="rv-ctl" href="/business/books?view=Preferences&new=settings">Invoice logo &amp; colours</Link>
                <Link className="rv-ctl" href="/business/books?view=Sales&kind=invoice&layouts=1">Browse invoice layouts</Link>
              </div>}
              <div className="flex flex-wrap gap-2">
                {AVATAR_PRESETS.map((emoji) => {
                  const preview = parseAvatar(emojiValue(emoji));
                  const active = business?.brand_emoji === emoji;
                  return (
                    <button
                      key={emoji}
                      onClick={() => updatePrefs({ brandEmoji: emoji })}
                      style={{ background: preview?.bg }}
                      className={`flex h-10 w-10 items-center justify-center rounded-full text-lg ${active ? "ring-2 ring-indigo ring-offset-2" : ""}`}
                    >
                      {emoji}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <section className="mt-6">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-text-secondary">More</p>
          <div className="flex flex-col gap-2.5">
            <LinkRow href="/business/billing" label="Billing" sub="Review recorded business fees" />
            <LinkRow href="/business/security" label="Security" sub="Review account security and workspace activity" />
            <LinkRow href="/business/api" label="Developer tools" sub="API access and request history" />
            {books&&<LinkRow href="/business/books?view=Activity" label="Books activity" sub="Review changes to business records" />}
            <ComingSoonRow label="Integrations" sub="HR and payroll connections" />
          </div>
        </section>
      </div>
    </BusinessShell>
  );
}
