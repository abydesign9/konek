"use client";
export function BenefitRows({value,set,recurring=false}:{value:string;set:(s:string)=>void;recurring?:boolean}){
 const blank=recurring?["mtn",""]:["airtime","mtn","",""];
 const rows=value?value.split("\n").map(line=>{
   const parts=line.split(",");return !recurring&&parts.length===3?["airtime",...parts]:parts;
 }):[blank];
 const save=(next:string[][])=>set(next.map(r=>r.join(",")).join("\n"));
 const columns=recurring?["Network","Phone"]:["Service","Network","Phone","Amount (₦)"];
 return <section className="my-4 min-w-0">
 <h3 className="mb-2 font-semibold">Recipients</h3>
 <div className="overflow-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-indigo/5"><tr>{[...columns,"Action"].map(c=><th key={c} className="p-2">{c}</th>)}</tr></thead>
 <tbody>{rows.map((r,i)=><tr key={i} className="border-t">{columns.map((c,j)=>{
 const options=c==="Network"?["mtn","airtel","glo","9mobile"]:c==="Service"?["airtime","data"]:null;
 const props={"aria-label":c+" "+(i+1),value:r[j]??"",className:"min-h-11 w-full rounded-lg border p-2",onChange:(e:{target:{value:string}})=>save(rows.map((row,k)=>k===i?columns.map((_,l)=>l===j?e.target.value.replace(/[,\r\n]/g,""):row[l]??""):row))};
 return <td key={c} className="p-1">{options?<select {...props}>{options.map(x=><option key={x}>{x}</option>)}</select>:<input {...props} style={{minWidth:c==="Phone"?140:98}} inputMode={c==="Phone"?"tel":"decimal"}/>}</td>;
 })}<td><button type="button" className="p-2" onClick={()=>save(rows.filter((_,k)=>i!==k))}>Remove</button></td></tr>)}</tbody></table></div>
 <button type="button" className="rv-ctl my-2" disabled={rows.length>=500} onClick={()=>save([...rows,blank])}>+ Add recipient</button>
 <details><summary>Paste a CSV list</summary><p>{columns.join(", ")}</p><textarea aria-label="Benefit recipients" rows={4} className="w-full rounded-xl border p-3" value={value} onChange={e=>set(e.target.value.replace(/\r/g,""))}/></details></section>
}
