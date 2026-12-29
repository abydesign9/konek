"use client";

import {accountPath} from "./AccountLink";
import { useRouter, usePathname } from "next/navigation";
import { useCallback } from "react";
import { V7Icon } from "./V7Icon";
import { useRef } from "react";
import Link from "next/link";

// Consistent in-app page header: back button + centered title + optional
// right-side action, sticky so it stays reachable while scrolling.
//
// The back button goes to the ACTUAL previous page (router.back()) so it
// mirrors native app navigation — it never yanks you to a fixed page you
// didn't come from. `backHref` is the fallback when there's no history to pop
// (deep link / fresh tab / PWA cold start). Super-responsive: a real button
// with instant press-scale and no tap delay.
export function PageHeader({
  title,
  backHref,
  backLabel = "Back",
  right,
}: {
  title: string;
  backHref: string;
  backLabel?: string;
  right?: React.ReactNode;
}) {
  const menu=useRef<HTMLDialogElement>(null);
  const path=usePathname();
  const business=path.startsWith("/business-account/");
  const staff=path.startsWith("/admin");
  const router = useRouter();

  const goBack = useCallback(() => {
    if(business){router.push(accountPath(backHref,true));return;}
    // history.length > 1 means there's an in-app page to return to. On a cold
    // deep-link it's 1, so fall back to backHref.
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(backHref);
    }
  }, [router, backHref,business]);

  return (
    <nav className="v7-header border-b border-indigo/10 bg-background">
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={goBack}
          aria-label={backLabel}
          className="raviion-card-shadow flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-indigo transition-transform duration-100 active:scale-90"
          style={{ touchAction: "manipulation" }}
        >
          <V7Icon name="arrow-left"/>
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center font-heading text-lg font-bold text-indigo">{title}</h1>
        <div className="flex min-w-[2.75rem] shrink-0 justify-end text-sm">{right??(staff||business?null:<>
          <button className="v7-open" type="button" aria-label="Menu" onClick={()=>menu.current?.showModal()}><V7Icon name="menu"/></button>
          <dialog className="v7-dialog" aria-label="Menu" ref={menu}>
            <div className="v7-between"><b>Menu</b><button type="button" onClick={()=>menu.current?.close()}>Close</button></div>
            {[["Activity","/transactions"],["Notifications","/notifications"],["Send & convert","/wallet/money"],["Agent dashboard","/agent"],["Rewards","/rewards"],["Settings","/settings"],["Support","/support"]].map(([label,url])=><Link key={url} href={url} onClick={()=>menu.current?.close()}>{label}</Link>)}
          </dialog>
        </>)}</div>
      </div>
    </nav>
  );
}
