"use client";
import {useEffect,useState} from "react";
export function useRetryDelay(){
 const [seconds,set]=useState(0);
 useEffect(()=>{
  if(seconds<=0)return;
  const timer=setTimeout(()=>set(n=>Math.max(0,n-1)),1000);
  return ()=>clearTimeout(timer);
 },[seconds]);
 function delay(response:Response){
  if(![429,503].includes(response.status))return;
  const n=Number(response.headers.get("Retry-After"));
  if(Number.isSafeInteger(n)&&n>0)set(Math.min(n,86400));
 }
 return {seconds,delay};
}
