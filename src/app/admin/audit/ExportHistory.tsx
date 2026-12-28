"use client";
import {useState} from "react";

export function ExportHistory({rows}:{rows:string[][]}){
 const [message,setMessage]=useState("");
 function download(){
   const csv=rows.map(row=>row.map(value=>{
     const text=/^\s*[=+@-]/.test(value)?"'"+value:value;
     return '"'+text.replaceAll('"','""')+'"';
   }).join(",")).join("\r\n");
   const link=document.createElement("a");
   link.href=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
   link.download="raviion-audit-"+new Date().toISOString().slice(0,10)+".csv";
   link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),1000);
   setMessage("Export prepared for "+(rows.length-1)+" visible events.");
 }
 return <div><button className="rv-ctl" disabled={rows.length<2} onClick={download}>Export page CSV</button><small role="status">{message}</small></div>;
}
