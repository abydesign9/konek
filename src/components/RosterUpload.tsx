"use client";
import {useState} from "react";
import {importRows} from "@/lib/business/importRows";

export async function table(file:File) {
 if(file.size>1024*1024)throw Error("Use a file smaller than 1 MB.");
 if(/\.csv$/i.test(file.name)){
  const {parse}=await import("papaparse");
  const result=parse(await file.text(),{skipEmptyLines:"greedy",delimiter:","});
  if(result.errors.length)throw Error("Check the CSV formatting.");
  return result.data;
 }
 if(!/\.docx$/i.test(file.name))throw Error("Choose a CSV file or a Word .docx table.");
 const {unzipSync,strFromU8}=await import("fflate");
 const bytes=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>entry.name==="word/document.xml"&&entry.originalSize<2000000})["word/document.xml"];
 if(!bytes)throw Error("Use a smaller Word document with one table.");
 const xml=strFromU8(bytes);
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error("Unsupported document.");
 const doc=new DOMParser().parseFromString(xml,"application/xml");
 const tables=doc.getElementsByTagNameNS("*","tbl");
 if(tables.length!==1||doc.querySelector("parsererror"))throw Error("Use one Word table with a header row.");
 return Array.from(tables[0].getElementsByTagNameNS("*","tr"),row=>Array.from(row.getElementsByTagNameNS("*","tc"),cell=>cell.textContent||""));
}

type Props={employees:(text:string)=>void;vendor?:never}|{vendor:(name:string,bank:string,number:string)=>void;employees?:never};
export function RosterUpload({employees,vendor}:Props){
 const [rows,setRows]=useState<string[][]>([]),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const headers=vendor?"name,bankCode,accountNumber":"fullName,department,network,phone";
 async function load(file:File){
  setRows([]);setError("");setBusy(true);
  try{setRows(importRows(await table(file),!!vendor))}
  catch(e){setError(e instanceof Error?e.message:"Unable to read this file.")}
  finally{setBusy(false)}
 }
 return <details className="rv-panel mb-4 text-sm">
 <summary className="cursor-pointer font-semibold">Import {vendor?"vendors":"employees"} from CSV or Word</summary>
 <p className="my-2 break-words">One table with these headers: {headers}. Keep numbers as text to preserve leading zeros. Files are read on your device.</p>
 <a className="rv-action" href={"data:text/csv;charset=utf-8,"+encodeURIComponent(headers+"\n")} download="raviion-template.csv">CSV template</a>
 <input aria-label="Upload list" disabled={busy} className="my-3 block w-full" type="file" accept=".csv,.docx" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void load(f)}}/>
 {error&&<p className="text-red-700" role="alert">{error}</p>}
 {rows.length>0&&<><p>{rows.length} rows checked. {vendor?"Review each vendor before saving.":"Review the list in the import form before saving."}</p>
 <div className="max-h-56 overflow-auto">{rows.map(([name,dept,number,phone],i)=><div className="flex items-center justify-between gap-3 border-b py-2" key={i}>{name} · •••• {(phone||number).slice(-4)}
 {vendor&&<button type="button" className="rv-action" onClick={()=>vendor(name,dept,number)}>Review</button>}</div>)}</div>
 {employees&&<button type="button" className="rv-action" onClick={()=>employees(rows.map(r=>r.join(",")).join("\n"))}>Review list</button>}
 <button type="button" className="ml-2 p-3" onClick={()=>setRows([])}>Clear</button></>}
 </details>
}
