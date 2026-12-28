"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";

type Phase = "loading" | "ready" | "error" | "expired" | "forbidden";
type Queue = { phase:Phase; refresh:()=>void };

export function useQueue<T>(path:string, field:string, enabled:boolean, delay=0) {
  const [revision, reload] = useState(0);
  const [result, set] = useState<{key:string;phase:Phase;rows:T[]}>();
  const key = path+"#"+revision;
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const timeout = window.setTimeout(() => controller.abort(), 18000);
      try {
        const response = await fetch("/api/admin/"+path, {cache:"no-store",signal:controller.signal});
        const data = response.ok ? await response.json() : null;
        const phase = response.status===401 ? "expired" : response.status===403 ? "forbidden" :
          Array.isArray(data?.[field]) ? "ready" : "error";
        if (active) set({key,phase,rows:phase==="ready" ? data[field] : []});
      } catch {
        if (active) set({key,phase:"error",rows:[]});
      } finally {
        window.clearTimeout(timeout);
      }
    }, delay);
    return () => {active=false;window.clearTimeout(timer);controller.abort();};
  }, [key, path, field, enabled, delay]);
  const current = enabled && result?.key===key ? result : {phase:"loading" as const,rows:[] as T[]};
  return {...current,refresh:()=>reload(n=>n+1)};
}

export function QueueBody({queue,children}:{queue:Queue;children:ReactNode}) {
  if (queue.phase==="ready") return <>{children}</>;
  if (queue.phase==="loading") return <p role="status">Loading records…</p>;
  if (queue.phase==="expired") return <Link href="/admin/login">Session expired. Sign in again</Link>;
  if (queue.phase==="forbidden") return <p role="alert">Your role no longer has access to these records.</p>;
  return <p role="alert">Couldn’t load these records. <button className="underline font-semibold" onClick={queue.refresh}>Try again</button></p>;
}
