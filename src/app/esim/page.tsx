import {FeaturePreview} from "@/components/ComingSoon";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/PageHeader";

interface EsimRow {
  id: string;
  status:string;
  recipient: {
    catalogProductId?: string;
    network?: string;
    planExternalId?: string;
  } | null;
  plan_meta: {
    place?: string;
    flag?: string;
    dataMb?: number;
    validityDays?: number;
  } | null;
  created_at: string;
}


export default async function MyEsimsPage(){

const userId =
await getSessionUserId();


if(!userId)
redirect("/login");



const {rows} =
await query<EsimRow>(

`SELECT 
 t.id,
 t.status,
 t.recipient,
 t.created_at,
 coalesce(c.meta,jsonb_build_object('place',coalesce(p.country,p.region,p.display_name),'dataMb',t.recipient->'dataMb','validityDays',t.recipient->'validityDays')) AS plan_meta

 FROM transactions t

 LEFT JOIN catalog_items c
 ON c.service_type='esim'
 AND c.vendor=t.vendor AND c.external_id=t.recipient->>'planExternalId'

 LEFT JOIN catalog_products p ON p.id::text=t.recipient->>'catalogProductId'
 WHERE t.user_id=$1
 AND t.type='esim'
 AND t.status IN ('delivered','pending_vendor','initiated','refunded') AND t.recipient->>'businessAccountId' IS NULL

 ORDER BY t.created_at DESC`,

[userId]

);



return (

<main className="min-h-screen bg-background">


<PageHeader

title="My eSIMs"

backHref="/home"

right={

<Link
href="/marketplace"
className="text-sm font-semibold text-raviion-green"
>
Explore
</Link>

}

/>



<div className="mx-auto max-w-lg px-4 py-4 sm:px-6">


<section className="relative mb-6 overflow-hidden rounded-3xl bg-indigo px-6 pb-7 pt-24 text-white">
  <Image src="/landing/raviion_esim_travel.jpg" alt="" fill sizes="(min-width:768px) 760px,100vw" className="object-cover"/>
  <div className="absolute inset-0 bg-[linear-gradient(105deg,#10102e_14%,#19125355_87%),linear-gradient(0deg,#12102f,transparent_80%)]"/>
  <div className="relative">
    <p className="text-xs font-semibold uppercase tracking-widest">Travel data</p>
    <h2 className="my-2 font-heading text-3xl font-bold tracking-tight">Your trips and plans</h2>
    <p>Find installation details, review past orders and check plan availability.</p>
  </div>
</section>
<details className="rv-panel mb-5"><summary className="cursor-pointer font-bold">Before you travel</summary>
  <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
    <li>Check that your phone supports eSIM and is network unlocked.</li>
    <li>Review destination coverage and when your plan starts.</li>
    <li>Use reliable Wi-Fi to install. Follow the plan’s data roaming instructions when you arrive.</li>
  </ol>
</details>
{rows.length===0 ? (

<div className="rounded-3xl bg-white border border-indigo/10 p-8 text-center">


<div className="text-5xl mb-4">

</div>


<h2 className="font-bold text-indigo">
My travel plans
</h2>


<p className="text-sm text-indigo/60 mt-2 mb-6">
Keep track of your data, installation and renewals here.
</p>



<Link

href="/marketplace"

className="inline-block rounded-xl bg-indigo text-white px-6 py-3 font-semibold"

>

Explore travel eSIMs

</Link>
<FeaturePreview kind="plan" open/>


</div>


):(


<div className="space-y-4">


{rows.map((item)=>(
<article key={item.id}>


<Link

key={item.id}

href={`/esim/${item.id}`}

className="block rounded-3xl bg-white border border-indigo/10 p-5 hover:border-indigo/30"

>


<div className="flex items-center justify-between">


<div className="flex items-center gap-3">


<div className="text-4xl">

{item.plan_meta?.flag ?? "🌍"}

</div>



<div>


<h2 className="font-bold text-indigo">

{item.plan_meta?.place ??
item.recipient?.network ??
"Global eSIM"}

</h2>



<p className="text-xs text-indigo/50">

{item.status==="delivered"?"Delivered":item.status==="refunded"?"Refunded":"Processing"} · {formatDateTime(item.created_at)}

</p>


</div>


</div>



<span className="text-raviion-green font-semibold text-sm">

View →

</span>


</div>




<div className="mt-5 rounded-2xl bg-indigo/5 p-4">


<div className="flex justify-between text-sm">

<span className="text-indigo/60">
Data Package
</span>


<span className="font-bold text-indigo">

{item.plan_meta?.dataMb
?
(item.plan_meta.dataMb/1000).toFixed(1)+"GB"
:
"Data"}

</span>


</div>



<div className="flex justify-between text-sm mt-2">


<span className="text-indigo/60">
Validity
</span>


<span className="font-bold text-indigo">

{item.plan_meta?.validityDays ?? "-"} days

</span>


</div>


</div>



</Link>
{item.status==="delivered" && <Link className="rv-action" href={"/marketplace?destination="+encodeURIComponent(item.plan_meta?.place??"")+(item.recipient?.catalogProductId?"&plan="+encodeURIComponent(item.recipient.catalogProductId):"")}>Check this plan and current prices →</Link>}
</article>
))}


</div>


)}





{rows.length>0 && <div className="mt-7 rounded-3xl border border-raviion-green/30 bg-raviion-green/5 p-5">


<h3 className="font-bold text-indigo">
Need more data?
</h3>


<p className="text-sm text-indigo/60 mt-1 mb-4">
Check available plans. A new eSIM is separate from your current plan.
</p>


<Link

href="/marketplace"

className="block text-center rounded-xl bg-indigo text-white py-3 font-semibold"

>

Find another plan

</Link>


</div>}



</div>


</main>

);

}
