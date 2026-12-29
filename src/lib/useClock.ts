import {useEffect,useState} from "react";

// Keep expiry labels current in a long-lived tab. Servers still verify deadlines.
export function useClock(){
 const [now,tick]=useState(Date.now);
 useEffect(()=>{
   const refresh=()=>tick(Date.now());
   const timer=window.setInterval(refresh,15000);
   document.addEventListener("visibilitychange",refresh);
   return ()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
 },[]);
 return now;
}
