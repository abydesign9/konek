import { notFound, redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { ShareReceiptButton } from "@/components/ShareReceiptButton";
import { PageHeader } from "@/components/PageHeader";
import { OrderDetails } from "./OrderDetails";

export default async function EsimUsagePage({params: paramsPromise}:{params: Promise<{txnId:string}>}) {
  const {txnId} = await paramsPromise;
  const userId=await getSessionUserId();
  if(!userId) redirect("/login");
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(txnId)) notFound();
  const {rows}=await query<{status:string;place:string;plan:string|null}>(`
    SELECT t.status,t.recipient->>'catalogProductId' AS plan,COALESCE(c.meta->>'place',p.country,p.region,c.name,'Travel') AS place
    FROM transactions t LEFT JOIN catalog_items c ON c.service_type='esim'
      AND c.external_id=t.recipient->>'planExternalId' AND c.vendor=t.vendor
    LEFT JOIN catalog_products p ON p.id::text=t.recipient->>'catalogProductId'
    WHERE t.id=$1 AND t.user_id=$2 AND t.type='esim'
      AND t.recipient->>'businessAccountId' IS NULL`,[txnId,userId]);
  if(!rows.length) notFound();
  const {place,status}=rows[0];
  return <main className="mx-auto min-h-screen max-w-lg px-5 pb-24 text-indigo">
    <PageHeader title="eSIM" backHref="/esim" backLabel="My eSIMs"/>
    <OrderDetails key={txnId} id={txnId} place={place} status={status}/>
    {status==="delivered" && <a className="block py-4 font-semibold underline" href={"/marketplace?destination="+encodeURIComponent(place==="Travel"?"":place)+(rows[0].plan?"&plan="+encodeURIComponent(rows[0].plan):"")}>Check this plan for another trip</a>}
    <ShareReceiptButton title="Raviion eSIM" text={place+" eSIM"}/>
  </main>;
}
