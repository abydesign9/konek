"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import {V7Icon} from "@/components/V7Icon";
import {MenuPanel} from "@/components/V7Panels";
import type { ProfileData } from "@/lib/profile/getProfile";

export function ProfileClient({ initial }: { initial: ProfileData | null }) {
  const [logoutError, setLogoutError] = useState(false);
  // Server-rendered data — renders immediately, no fetch waterfall.
  const [profile] = useState<ProfileData | null>(initial);
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    setLogoutError(false);
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST", headers: { Accept: "application/json" }, redirect: "error"
      });
      if (!res.ok || !(await res.json()).ok) throw new Error();
      window.location.replace("/login");
    } catch {
      setLogoutError(true);
      setLoggingOut(false);
    }
  }

  return (
    <div className="v7-stack">
      <section className="rv-panel v7-profile">
        <Link href="/profile/account" className="flex items-center gap-4">
          <Avatar value={profile?.avatar_url??null} name={profile?.full_name||profile?.email||profile?.phone||"Account"} size={78}/>
          <div className="min-w-0">
            <h2>{profile?.full_name||"Account information"}</h2>
            <p className="truncate text-sm">{profile?.email||profile?.phone}</p>
            <span>Personal account</span>
          </div>
        </Link>
        <Link className="v7-custom" href="/profile/account#photo"><V7Icon name="camera"/>{profile?.avatar_url?"Change photo":"Add photo"}</Link>
      </section>
      <MenuPanel title="My account" items={[
        ["Account information","Name, phone and address","/profile/account","contact"],
        ["Identity verification","Steps and status","/kyc","badge-check"],
        ["Settings","PIN, recovery and security","/settings","settings"],
        ["Invite friends","Copy or share your link","/invite","mail"],
        ["My eSIMs","Manage or buy again","/esim","signal"],
        ["Agent dashboard","Sales and commissions","/agent","store"],
        ["About Raviion","FAQs and support","/profile/about","info"]
      ]}/>
      <MenuPanel title="More" items={[
        ["Rewards","Milestones and coins","/rewards","gift"],
        ["Squads","Your groups","/squads","users-round"],
        ["Support","Get help","/support","headphones"],
      ]}/>
      <MenuPanel title="Quick links" items={[
        ["My referrals","Track invitations","/invite","layers"],
        ["Favourites","Saved recipients","/wallet/money?tab=Send","user"],
        ["Security & devices","Manage your sessions","/settings/sessions","shield"]
      ]}/>
      {logoutError && <p role="alert">Couldn’t confirm sign-out. Check your connection and try again.</p>}
      <button
        onClick={logout}
        disabled={loggingOut}
        className="raviion-card-shadow mt-6 w-full rounded-2xl bg-white px-4 py-3.5 text-center text-sm font-semibold text-red-600 disabled:opacity-50"
      >
        {loggingOut ? "Logging out…" : "Log out"}
      </button>

    </div>
  );
}
