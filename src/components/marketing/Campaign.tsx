"use client";
import type {ContentPage} from "@/lib/content/contentPages";
import {useEffect,useState} from "react";

export function Campaign(){
 const [page,setPage]=useState<ContentPage>();
 useEffect(()=>{
   const c=new AbortController();
   const timer=setTimeout(()=>c.abort(),6000);
   fetch("/api/public/homepage",{cache:"no-store",signal:c.signal}).then(r=>r.ok?r.json():null)
    .then(result=>{
      const p:ContentPage|undefined=result?.page;
      if(c.signal.aborted||p?.published!==true||typeof p.title!=="string"||!p.title.trim()||
         (p.subtitle!==null&&typeof p.subtitle!=="string")||!Array.isArray(p.sections))return;
      setPage({...p,sections:p.sections.filter(s=>s&&typeof s.label==="string"&&typeof s.heading==="string"&&typeof s.body==="string")});
    }).catch(()=>{}).finally(()=>clearTimeout(timer));
   return ()=>{clearTimeout(timer);c.abort();};
 },[]);
 if(!page)return null
 return <section className="rv-block"><h2>{page.title}</h2><p>{page.subtitle}</p>
 {page.sections.map((s,i)=><article key={i}><small>{s.label}</small><h3>{s.heading}</h3><p>{s.body}</p></article>)}</section>
}
