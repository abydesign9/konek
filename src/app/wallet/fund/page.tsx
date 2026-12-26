import { newOrdersAllowed } from "@/lib/security/programmes";
import {getSessionUserId} from "@/lib/auth/session";
import {getBalance} from "@/lib/ledger/balance";
import {query} from "@/lib/db";
import {redirect} from "next/navigation";
import FundingForm from "./FundingForm";

export default async function Page(){
  const user=await getSessionUserId();
  if(!user) redirect("/login");
  const {rows:[wallet]}=await query<{full_name:string|null;id:string|null}>(
    "SELECT u.full_name,a.id FROM users u LEFT JOIN ledger_accounts a ON a.owner_id=u.id AND a.owner_type='user' AND a.kind='wallet' AND a.currency='NGN' WHERE u.id=$1",[user]);
  return <FundingForm enabled={newOrdersAllowed()} name={wallet?.full_name||"Personal"} balance={wallet?.id?await getBalance(wallet.id):null}/>;
}
