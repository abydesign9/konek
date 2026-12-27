"use client";

import {createContext,type ReactNode} from "react";
import {usePathname} from "next/navigation";
import {ComingSoon} from "./ComingSoon";

export const PreviewOnly=createContext(false);
export function PurchasePreview({children}:{children:ReactNode}){
  const path=usePathname();
  return <PreviewOnly.Provider value={true}>
    {path!=="/wallet/naira-account"&&<div className="mx-auto flex max-w-lg flex-wrap items-center justify-center gap-2 px-4 pt-3 text-xs">
      <ComingSoon/> Preview only · No payment will be taken
    </div>}
    {children}
  </PreviewOnly.Provider>;
}
