"use client";
import Image from "next/image";
import Link from "next/link";
import {useState} from "react";

const stories=[
 ["Personal","Your money.","Your next move.","Buy data for the week, check a bill or plan a trip. Keep your payments, cards and connectivity together in Raviion.","lifestyle_day","Explore the app","/personal"],
 ["Travel","Pack your plans.","Leave room to roam.","Find data for your next trip. Compare destinations, plan duration and coverage before you go.","esim_travel","Explore connectivity","/connectivity"],
 ["Business","Keep your team","moving.","Prepare payments, review vendor details and track what your team spends in one workspace.","business_day","Explore business","/business-solutions"]
];
export function Campaign(){
 const [index,setIndex]=useState(0);
 const [tag,first,last,copy,image,label,url]=stories[index];
 return <>
 <section className="rv-campaign" aria-label="Explore Raviion">
 <Image priority fill sizes="(max-width: 1320px) 100vw, 1320px" alt="" src={`/landing/raviion_${image}.jpg`}/>
 <p>Raviion / {tag}</p>
 <h1 aria-live="polite">{first}<br/>{last}</h1>
 <p>{copy}</p>
 <div className="flex flex-wrap gap-3"><Link href={url}>{label}</Link><Link href="/help">Get help</Link></div>
 <div role="group" aria-label="Choose a story">{stories.map(([name],i)=><button key={name} aria-pressed={index===i} onClick={()=>setIndex(i)}>{name}</button>)}</div>
 </section>
 <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 rounded-3xl bg-background p-6"><h2 className="text-xl">Find your way around</h2>
 {[[ "Airtime","/buy/airtime"],["Mobile data","/buy/data"],["Electricity","/buy/electricity"],["Travel eSIM","/marketplace"],["My cards","/cards"]].map(([name,href])=><Link className="rv-action" href={href} key={href}>{name} ↗</Link>)}</div>
 <p className="mx-auto max-w-6xl px-5 py-4 text-sm text-text-secondary">Pilot access · Live payments and vending are currently unavailable.</p>
 </>
}
