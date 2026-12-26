"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

export function ConnectionNotice(){
  const [offline,setOffline]=useState(false);
  useEffect(()=>{
    const check=()=>setOffline(!navigator.onLine);
    check();
    window.addEventListener("online",check);
    window.addEventListener("offline",check);
    return ()=>{
      window.removeEventListener("online",check);
      window.removeEventListener("offline",check);
    };
  },[]);
  if(!offline)return null;
  return <aside role="status" className="sticky top-0 z-50 bg-[#fff2ce] px-5 py-4 text-sm text-indigo shadow-sm">
    <strong>You’re offline. </strong>Reconnect and check the status of any pending payment before trying again.{" "}
    <Link href="/transactions" prefetch={false} className="font-semibold underline">View activity</Link>
  </aside>;
}
