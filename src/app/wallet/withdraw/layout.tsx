import {newOrdersAllowed} from "@/lib/security/programmes";
import {PurchasePreview} from "@/components/PurchasePreview";
import { ReactNode } from "react";
import WithdrawalGate from "@/components/WithdrawalGate";

export default function WithdrawLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <WithdrawalGate>
      {newOrdersAllowed()?children:<PurchasePreview>{children}</PurchasePreview>}
    </WithdrawalGate>
  );
}
