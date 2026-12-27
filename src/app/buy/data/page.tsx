"use client";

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
    dataMb?:number;
    validityDays?:number;
  };
}


const NETWORKS = [
"MTN",
"Airtel",
"Glo",
"9mobile"
];


function naira(minor:number){

return `₦${(minor/100).toLocaleString()}`;

}



export default function DataPage(){

const {send,loading,uncertain,previous,repeat}=usePurchaseReceipt();


const [plans,setPlans] =
useState<Plan[]>([]);

const [network,setNetwork] =
useState("");

const [phone,setPhone] =
useState("");

const [selected,setSelected] =
useState<Plan|null>(null);

const [pin,setPin] =
useState("");

const [showPin,setShowPin] =
useState(false);


const [error,setError] =
useState("");




useEffect(()=>{

fetch("/api/catalog?serviceType=data")
.then(res=>res.json())
.then(data=>setPlans(data.plans ?? []));

},[]);




const [budget,setBudget]=useState("");
const visiblePlans =
plans.filter(
(plan)=>
!network ||
plan.network.toUpperCase()===network.toUpperCase()
);




function proceed(){

if(!network){

setError("Select a network");
return;

}


if(!phone){

setError("Enter phone number");
return;

}


if(!selected){

setError("Choose a data plan");
return;

}


setError("");
setShowPin(true);

}





async function submit(finalPin:string) {
    setPin("");
    setError("");
    await send({serviceType:"data",network:selected!.network,phone,planExternalId:selected!.external_id,walletMinor:Number(selected!.price_minor),pin:finalPin},message=>{
      setError(message);
      setShowPin(false);
    });
  }

  if (uncertain) return <CheckPurchase previous={previous} repeat={repeat}/>;

  if(showPin){

return (

<main className="min-h-screen bg-background flex items-center justify-center px-6">


<div className="w-full max-w-sm rounded-2xl bg-white px-4 py-6 raviion-card-shadow">


<h1 className="text-lg font-bold text-indigo text-center mb-2">
Confirm Data Purchase
</h1>


<p className="text-center text-sm text-indigo/60 mb-6">
{selected?.name} · {phone} · {naira(Number(selected?.price_minor))}
</p>


<PinPad demoAmount={Number(selected?.price_minor)}

value={pin}

onChange={setPin}

onComplete={submit}

/>


{loading && (

<p className="text-center text-sm text-indigo/50 mt-4">
Processing...
</p>

)}


{error && (

<p className="text-center text-sm text-red-600 mt-4">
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
title="Mobile data"
backHref="/home"
/>
<h2 className="mx-auto max-w-lg px-4 pt-2 text-2xl">Find a data plan</h2>



<div className="mx-auto mb-28 mt-4 w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-4 raviion-card-shadow sm:p-6">


<p className="text-sm text-indigo/60 mb-6">
Choose a bundle and stay connected.
</p>



<div className="mb-5 grid grid-cols-2 gap-2 min-[360px]:grid-cols-4">

{NETWORKS.map(item=>(

<button

key={item}

onClick={()=>{

setNetwork(item);
setSelected(null);

}}

className={`rounded-xl py-3 font-semibold text-sm ${
network===item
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

value={phone}

onChange={(e)=>setPhone(e.target.value)}

placeholder="Phone number"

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
"border-indigo/10 bg-white"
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


<p className="text-xs text-indigo/50 mt-2">

{plan.meta?.dataMb
?
`${plan.meta.dataMb / 1000}GB`
:
""}

{plan.meta?.validityDays
?
` · ${plan.meta.validityDays} days`
:
""}

</p>


</button>

))}


</div>





<button

onClick={proceed}

className="mt-6 w-full rounded-xl bg-indigo text-white py-3.5 font-semibold"

>

Continue

</button>



{error && (

<p className="mt-4 text-sm text-red-600">
{error}
</p>

)}



</div>


<Favourites kind="data" choose={item=>{setNetwork(NETWORKS.find(n=>n.toLowerCase()===item.network.toLowerCase())||"");setPhone(item.subscriber);setSelected(null);setPin("");setError("");}}/>
</main>

);


}
