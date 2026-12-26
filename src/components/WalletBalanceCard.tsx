"use client";

import Link from "next/link";
import { useBalancePrivacy } from "./BalancePrivacy";
import { BalanceEye } from "./BalanceHero";
import { IconGift, IconHistory, IconWallet } from "./icons";
import type { ReactNode } from "react";

// Balance hero with the four quick-actions living INSIDE the card (Flyspeed-style
// tab-bar-in-a-card): Add money / Withdraw / History / Earn, so the wallet reads
// as one native module.
function QuickAction({ href, label, icon }: { href: string; label: string; icon: ReactNode }) {
  return (
    <Link href={href} className="raviion-tile flex flex-1 flex-col items-center gap-1.5">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-lg text-white backdrop-blur">
        {icon}
      </span>
      <span className="text-[11px] font-semibold text-white/85 min-[360px]:text-xs">{label}</span>
    </Link>
  );
}

export default function WalletBalanceCard({ balanceMinor }: { balanceMinor: number }) {
  const [hidden, setHidden] = useBalancePrivacy();

  return (
    <section className="px-4">
      <div className="raviion-hero raviion-card-shadow rounded-2xl px-4 pb-4 pt-2 text-white">
        <div className="flex items-start justify-between">
          <div>
            <p className="mb-1 flex items-center gap-2 text-sm font-medium text-white/85">
              Naira Wallet
              <button
                type="button"
                onClick={() => setHidden((h) => !h)}
                aria-label={hidden ? "Show balance" : "Hide balance"}
                className="grid h-11 w-11 place-items-center"
              >
                <BalanceEye hidden={hidden} />
              </button>
            </p>
            <p className="break-all font-heading text-[1.875rem] font-bold leading-none">
              {hidden ? "₦••••••" : `₦${(balanceMinor / 100).toLocaleString("en-NG", {minimumFractionDigits: 2, maximumFractionDigits: 2})}`}
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-5 flex items-stretch justify-between gap-1">
          <QuickAction href="/wallet/fund" label="Add money" icon="+" />
          <QuickAction href="/wallet/withdraw" label="Withdraw" icon={<IconWallet className="h-5 w-5" />} />
          <QuickAction href="/wallet/history" label="History" icon={<IconHistory className="h-5 w-5" />} />
          <QuickAction href="/invite" label="Earn" icon={<IconGift className="h-5 w-5" />} />
        </div>
      </div>
    </section>
  );
}
