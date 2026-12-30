"use client";

import { usePathname } from "next/navigation";


export function LiveChatBubble() {
  const pathname = usePathname();

  if(pathname==="/business/support"||!(pathname==="/business"||pathname.startsWith("/business/")))return null;
  return (
    <a
      href="/business/support"
      aria-label="Business support"
      title="Business support"
      className="raviion-tile fixed right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-raviion-green text-xl text-white shadow-lg active:scale-95"
      style={{ bottom: "calc(env(safe-area-inset-bottom) + 84px)", touchAction: "manipulation" }}
    >
      💬
    </a>
  );
}
