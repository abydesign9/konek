import {useState} from "react";
import {table} from "@/components/RosterUpload";
import {parseContacts} from "@/lib/books/importContacts";
import type {Run} from "./Compose";

export function Import({run}:{run:Run}){
 const [rows,set]=useState<string[][]>([]),[error,warn]=useState(""),[loading,lock]=useState(false);
 async function load(file:File){
   set([]);warn("");lock(true);
   try{
     const input=await table(file);
     parseContacts(input);
     set(input);
   }catch(e){warn(e instanceof Error?e.message:"Unable to import these records.");}
   finally{lock(false);}
 }
 return <details className="panel">
   <summary className="cursor-pointer font-semibold">Import customers and suppliers</summary>
   <p className="my-3">Use one CSV or Word table with up to 100 rows. Enter customer or supplier under type. Keep phone numbers as text.</p>
   <a className="button" download="contacts.csv" href="data:text/csv;charset=utf-8,type%2Cname%2Cemail%2Cphone%2Caddress%0A">Download CSV template</a>
   <input aria-label="Import contacts" type="file" accept=".csv,.docx" disabled={loading} onChange={e=>{const file=e.target.files?.[0];if(file)void load(file);e.target.value="";}}/>
   {error&&<p role="alert" className="alert">{error}</p>}
   {rows.length>1&&<>
    <div className="my-3 max-h-72 overflow-auto">{rows.slice(1).map((r,i)=><p className="entry" key={i}>{r.filter(Boolean).join(" · ")}</p>)}</div>
    <button className="primary" onClick={()=>void run({action:"importContacts",rows})}>Save {rows.length-1} contacts</button>
    <button onClick={()=>set([])}>Discard</button>
   </>}
 </details>;
}
