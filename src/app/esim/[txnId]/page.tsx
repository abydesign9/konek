import { notFound, redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { ShareReceiptButton } from "@/components/ShareReceiptButton";
import { PageHeader } from "@/components/PageHeader";
import { OrderDetails } from "./OrderDetails";

export default async function EsimUsagePage({params:{txnId}}:{params:{txnId:string}}) {
  const userId=await getSessionUserId();
  if(!userId) redirect("/login");
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(txnId)) notFound();
  const {rows}=await query<{status:string;place:string}>(`
    SELECT t.status,COALESCE(c.meta->>'place',c.name,'Travel') AS place
    FROM transactions t LEFT JOIN catalog_items c ON c.service_type='esim'
      AND c.external_id=t.recipient->>'planExternalId' AND c.vendor=t.vendor
    WHERE t.id=$1 AND t.user_id=$2 AND t.type='esim'
      AND t.recipient->>'businessAccountId' IS NULL`,[txnId,userId]);
  if(!rows.length) notFound();
  const {place,status}=rows[0];
  return <main className="mx-auto min-h-screen max-w-lg px-5 pb-24 text-indigo">
    <PageHeader title="eSIM" backHref="/esim" backLabel="My eSIMs"/>
    <OrderDetails key={txnId} id={txnId} place={place} status={status}/>
    <ShareReceiptButton title="Konek eSIM" text={place+" eSIM"}/>
  </main>;
}
