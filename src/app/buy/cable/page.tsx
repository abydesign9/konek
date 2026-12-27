"use client";

import {BillSummary,type Check} from "@/components/RecoveryCards";
import {BillLookup} from "@/components/BillLookup";
import { Favourites } from "@/components/BillFavourites";
import { CheckPurchase, usePurchaseReceipt } from "@/components/usePurchaseReceipt";

import { useEffect, useState } from "react";

import { PageHeader } from "@/components/PageHeader";
import { PinPad } from "@/components/PinPad";


interface Plan {
  id:string;
  external_id:string;
  name:string;
  price_minor:string;
  network:string;
  meta?:{
    validityDays?:number;
  };
}


const PROVIDERS = [
  "DSTV",
  "GOTV",
  "STARTIMES"
];


function naira(minor:number){

  return `₦${(minor/100).toLocaleString()}`;

}



export default function CablePage(){

const {send,loading,uncertain,previous,repeat}=usePurchaseReceipt();

const [plans,setPlans] = useState<Plan[]>([]);

const [provider,setProvider] = useState("");

const [smartcard,setSmartcard] = useState("");

const [selected,setSelected] = useState<Plan|null>(null);

const [pin,setPin] = useState("");

const [showPin,setShowPin] = useState(false);


const [error,setError] = useState("");




useEffect(()=>{

fetch("/api/catalog?serviceType=cable")
.then(res=>res.json())
.then(data=>setPlans(data.plans ?? []));

},[]);




const [budget,setBudget]=useState("");
const visiblePlans =
plans.filter(
(plan)=>
!provider ||
plan.network.toUpperCase()===provider
);





const [check,setCheck]=useState<Check|null>(null);
const lookup={serviceType:"cable",network:selected?.network,phone:smartcard.trim(),
  planExternalId:selected?.external_id,amountMinor:Number(selected?.price_minor)};

async function submit(finalPin:string) {
    setPin("");
    setError("");
    await send({checkId:check?.checkId,serviceType:"cable",network:selected!.network,phone:smartcard,planExternalId:selected!.external_id,walletMinor:Number(selected!.price_minor),pin:finalPin},message=>{
      setError(message);
      setShowPin(false);
    });
  }

  if (uncertain) return <CheckPurchase previous={previous} repeat={repeat}/>;

  if(showPin && check){

return (

<main className="min-h-screen bg-background flex items-center justify-center px-6">


<div className="w-full max-w-sm rounded-2xl bg-white px-4 py-6 raviion-card-shadow">


<h1 className="text-lg font-bold text-indigo text-center mb-2">
Confirm Cable Payment
</h1>


<p className="text-sm text-indigo/60 text-center mb-6">

{selected?.name} · {smartcard} · {naira(Number(selected?.price_minor))}

</p>


<div className="mb-4"><BillSummary check={check}/></div>
    <PinPad demoAmount={Number(selected?.price_minor)}

value={pin}

onChange={setPin}

onComplete={submit}

/>


<button disabled={loading} className="min-h-12 w-full underline" onClick={()=>{setPin("");setShowPin(false);}}>Go back</button>
{loading && (

<p className="mt-4 text-center text-sm text-indigo/50">
Processing...
</p>

)}


{error && (

<p className="mt-4 text-center text-sm text-red-600">
{error}
</p>

)}


</div>


</main>

);

}





return (

<main className="min-h-screen bg-background">


<PageHeader
title="Cable TV"
backHref="/home"
/>
<h2 className="mx-auto max-w-lg px-4 pt-2 text-2xl">Renew a TV package</h2>



<div className="mx-auto mb-28 mt-4 w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-4 raviion-card-shadow sm:p-6">


<p className="text-sm text-indigo/60 mb-6">
Pay your TV subscription instantly.
</p>




<div className="grid grid-cols-3 gap-2 mb-6">


{PROVIDERS.map(item=>(

<button

key={item}

onClick={()=>{

setProvider(item);
setSelected(null);

}}

className={`rounded-xl py-3 text-sm font-semibold ${
provider===item
?
"bg-indigo text-white"
:
"bg-white border text-indigo"
}`}

>

{item}

</button>

))}


</div>





<input

value={smartcard}

onChange={(e)=>setSmartcard(e.target.value)}

placeholder="Smartcard / IUC number"

className="w-full rounded-xl border px-4 py-3 mb-5"

/>





<div className="flex flex-col gap-3">


<label className="block text-sm font-semibold">Your budget (₦)
<input type="number" min="0" step="0.01" inputMode="decimal" placeholder="Enter a maximum amount" value={budget} onChange={e=>{setBudget(e.target.value);setSelected(null)}} className="mt-2 w-full rounded-xl border p-3"/>
<span className="mt-1 block text-xs font-normal text-text-secondary">Only available plans within your budget are shown. The provider sets the final price.</span></label>
{budget&&!visiblePlans.some(p=>Number(p.price_minor)<=Math.round(Number(budget)*100))&&<p role="status">No matching plans. Try a higher amount.</p>}
{visiblePlans.filter(p=>!budget||Number(p.price_minor)<=Math.round(Number(budget)*100)).map(plan=>(

<button

key={plan.id}

onClick={()=>setSelected(plan)}

className={`rounded-2xl border p-4 text-left ${
selected?.id===plan.id
?
"border-raviion-green bg-raviion-green/10"
:
"bg-white border-indigo/10"
}`}

>


<div className="flex justify-between">

<span className="font-semibold text-indigo">
{plan.name}
</span>


<span className="font-bold text-indigo">
{naira(Number(plan.price_minor))}
</span>


</div>


</button>

))}


</div>




<BillLookup key={JSON.stringify(lookup)} input={lookup} confirmed={result=>{setCheck(result);setError("");setShowPin(true);}}/>
{error && (

<p className="mt-4 text-sm text-red-600">
{error}
</p>

)}



</div>


<Favourites kind="cable" choose={item=>{setProvider(item.network.toUpperCase());setSmartcard(item.subscriber);setSelected(null);setPin("");setError("");}}/>
</main>

);

}
