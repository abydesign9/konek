"use client";
import {useEffect} from "react";
import {mountHome} from "./mountHome";

export function HomeMotion(){
  useEffect(()=>{
    const root=document.getElementById("top");
    if(root)return mountHome(root);
  },[]);
  return null;
}
