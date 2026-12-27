"use client";
import {useRef,useState} from "react";
import {useRouter} from "next/navigation";
import type {Settings,Setting,Saved} from "@/lib/profile/personal";

export function usePersonal<K extends Setting>(account:string,key:K,saved?:Saved<Settings[K]>){
  const router=useRouter();
  const revision=useRef(saved?.revision??0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function save(value:Settings[K]){
    if(busy)return false;
    setBusy(true);setMessage("");
    try{
      const res=await fetch("/api/settings/personal",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({key,value,account,revision:revision.current})});
      const result=await res.json();
      if(!res.ok){setMessage(result.error||"Couldn’t save. Try again.");return false;}
      revision.current=result.revision;
      router.refresh();
      return true;
    }catch{setMessage("Couldn’t confirm the change. Reload and check your settings.");return false;}
    finally{setBusy(false);}
  }
  return {save,busy,message};
}
