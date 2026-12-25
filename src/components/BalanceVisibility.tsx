"use client";

import { BalanceEye } from "./BalanceHero";
import { useState } from "react";

export default function BalanceVisibility({
  amount,
}: {
  amount: string;
}) {

  const [hidden, setHidden] = useState(false);

  return (
    <span className="inline-flex max-w-full items-center">

      <span className="min-w-0 break-all">
        {hidden ? "••••••" : amount}
      </span>

      <button
        type="button"
        onClick={() => setHidden(!hidden)}
        className="relative z-10 grid h-11 w-11 shrink-0 place-items-center"
        aria-label={hidden ? "Show balance" : "Hide balance"}
      >
        <BalanceEye hidden={hidden} />
      </button>

    </span>
  );
}
