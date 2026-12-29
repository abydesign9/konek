"use client";
import {useEffect,useRef,type ReactNode} from "react";

// Native modal provides focus containment and restores the opener on dismissal.
export function PortalDrawer({children,close,label}:{children:ReactNode;close:()=>void;label:string}){
 const ref=useRef<HTMLDialogElement>(null);
 const latest=useRef(close);
 useEffect(()=>{latest.current=close;},[close]);
 useEffect(()=>{
   const dialog=ref.current!;
   const desktop=matchMedia("(min-width: 1024px)");
   const resized=()=>{if(desktop.matches)latest.current();};
   const previous=document.body.style.overflow;
   document.body.style.overflow="hidden";
   dialog.showModal();
   desktop.addEventListener("change",resized);
   return ()=>{desktop.removeEventListener("change",resized);dialog.close();document.body.style.overflow=previous;};
 },[]);
 return <dialog className="rv-drawer" ref={ref} aria-label={label} onCancel={close}
   onClick={e=>{if(e.target===ref.current)close();}}>
   <aside className="rv-rail"><button className="rv-dismiss" type="button" aria-label="Close menu" onClick={close}>×</button>{children}</aside>
 </dialog>;
}
