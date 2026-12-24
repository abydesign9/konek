import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUserId } from "@/lib/auth/session";
import { ngnActivity } from "@/lib/wallet/ngnActivity";
import { NgnSummary, NgnMovement } from "@/components/NgnCards";

export const dynamic="force-dynamic";
export default async function Activity(){
  const owner=await getSessionUserId();
  if (!owner) redirect("/login");
  const data=await ngnActivity(owner);
  return <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-8 pb-32 text-indigo">
    <Link href="/wallet">← Wallet</Link>
    <h1 className="font-heading text-2xl font-bold">NGN activity</h1>
    <NgnSummary {...data}/>
    <div className="flex justify-between"><h2 className="font-semibold">Deposits and withdrawals</h2><a href="/wallet/activity" className="underline">Refresh</a></div>
    {data.items.map(item=><NgnMovement key={item.id} item={item}/>)}
    {!data.items.length&&<p>No payments yet.</p>}
    <Link href="/wallet" className="py-3 underline">Back to wallet</Link>
  </main>;
}
