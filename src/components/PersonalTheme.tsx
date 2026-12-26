"use client";
import {useEffect,useState,type ReactNode} from "react";

export function PersonalTheme({children,screen}:{children:ReactNode;screen:string}){
  const [dark,setDark]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    const media=window.matchMedia("(prefers-color-scheme: dark)");
    let theme="light";
    const update=()=>setDark(theme==="dark"||theme==="system"&&media.matches);
    const changed=(e:Event)=>{
      ctrl.abort();
      theme=(e as CustomEvent<string>).detail;
      update();
    };
    window.addEventListener("raviion:appearance",changed);
    media.addEventListener("change",update);
    fetch("/api/settings/me",{cache:"no-store",signal:ctrl.signal})
      .then(async r=>{
        if(!r.ok)return;
        const value=await r.json();
        if(!ctrl.signal.aborted){theme=value.theme;update();}
      }).catch(()=>{});
    return ()=>{
      ctrl.abort();
      media.removeEventListener("change",update);
      window.removeEventListener("raviion:appearance",changed);
    };
  },[]);
  return <div className="rv-personal" data-theme={dark?"dark":"light"} data-screen={screen}>{children}</div>;
}
