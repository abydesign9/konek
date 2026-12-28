"use client";

import {createContext,type ReactNode} from "react";
import {usePathname} from "next/navigation";
import {ComingSoon} from "./ComingSoon";

export const PreviewOnly=createContext(false);
export function PurchasePreview({children,liveAirtime=false}:{children:ReactNode;liveAirtime?:boolean}){
  const path=usePathname();
  if(liveAirtime&&path==="/buy/airtime")return <><p className="mx-auto max-w-lg p-3 text-center text-sm font-semibold">Live airtime · VTpass will debit your NGN wallet when you confirm with your PIN.</p>{children}</>;
  return <PreviewOnly.Provider value={true}>
    {path!=="/wallet/naira-account"&&<div className="mx-auto flex max-w-lg flex-wrap items-center justify-center gap-2 px-4 pt-3 text-xs">
      <ComingSoon/> Preview only · No payment will be taken
    </div>}
    {children}
  </PreviewOnly.Provider>;
}
