"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {businessFetch} from "@/lib/business/scopedFetch";

export function useRecords<T>(endpoint:string){
 const [name,setName]=useState<string>();
 const [records,setRecords]=useState<T[]>();
 const [error,setError]=useState("");
 const [attempt,reload]=useState(0);
 const resource=JSON.stringify([endpoint,attempt]);
  const [lastResource,rememberResource]=useState(resource);
  if(lastResource!==resource){
    rememberResource(resource);
    setError("");
   setRecords(undefined);
  }
  useEffect(()=>{
   const controller=new AbortController();
   const options={signal:controller.signal};

   async function read(){
     const res=await businessFetch(endpoint,options);
     if(!res.ok)throw Error(res.status===403?"You don’t have access to these records.":"");
     const result=await res.json();
     if(!Array.isArray(result.entries))throw Error();
     if(!controller.signal.aborted)setRecords(result.entries);
   }
   void read().catch(e=>{if(!controller.signal.aborted)setError(e.message==="You don’t have access to these records."?e.message:"Records unavailable. Please try again.");});
   void businessFetch("/api/business/me",options).then(r=>r.ok?r.json():null).then(d=>{
     if(!controller.signal.aborted)setName(d?.business?.legal_name);
   }).catch(()=>{});
   return ()=>controller.abort();
 },[attempt,endpoint]);
 const status=error?<p role="alert">{error} <button className="rv-ctl" onClick={()=>reload(v=>v+1)}>Retry</button></p>:!records?<p role="status">Loading records…</p>:null;
 return {records,name,status};
}

export function ControlTitle({title,description,back="/business/settings"}:{title:string;description:string;back?:string}){
 return <header className="rv-control-title">
  <div><span>Controls</span><Link href={back}>← Back</Link></div>
  <h1>{title}</h1><p>{description}</p>
 </header>;
}

export function ControlLink({href,icon,title,note,action}:{href:string;icon:string;title:string;note:string;action:string}){
 return <Link className="rv-control-line" href={href}>
  <span aria-hidden="true">{icon}</span><div><strong>{title}</strong><small>{note}</small></div><b>{action}</b><span aria-hidden="true">›</span>
 </Link>;
}
