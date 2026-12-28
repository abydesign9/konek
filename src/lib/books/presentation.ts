type Row=(string|number)[];
function escape(value:string|number){
 return String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
}
export function reportFile(rows:Row[],mode:"slides"|"document"){
 const title=rows[0].map(escape).join(" · ");
 const parts=rows.slice(1),pages:string[]=[];
 const step=mode==="slides"?7:Math.max(parts.length,1);
 for(let i=0;i<parts.length;i+=step){
   const body=parts.slice(i,i+step).map(row=>"<tr>"+row.map(x=>"<td>"+escape(x)+"</td>").join("")+"</tr>").join("");
   pages.push('<section><header>raviion &nbsp; / &nbsp; Business</header><h1>'+title+'</h1><table><tbody>'+body+
    '</tbody></table><footer>Management report &nbsp; · &nbsp; '+(pages.length+1)+' / '+Math.ceil(parts.length/step)+'</footer></section>');
 }
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;"><title>'+title+
  '</title><style>body{font:16px system-ui;margin:0;color:#21315b;background:#f1f4f8}section{box-sizing:border-box;margin:auto auto 1rem;max-width:1320px;padding:4vw;background:white;border-top:8px solid #5d52ff;break-after:page;overflow-wrap:anywhere}section:last-child{break-after:auto}header,footer{font-weight:650;color:#4551a9}footer{margin-top:2em}h1{font-size:clamp(24px,3vw,46px)}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}td{padding:.8em .5em;max-width:16vw}td:first-child{font-weight:600}tr:nth-child(odd){background:#f1f4fa}tr{break-inside:avoid}'+
  (mode==="slides"?'html{scroll-snap-type:y proximity}section{scroll-snap-align:start;min-height:100vh}@page{size:landscape}':'')+
  '@media(max-width:700px){tr{display:grid;grid-template-columns:1fr 1fr}td{max-width:none}}@media print{section{min-height:auto;padding:1em;margin:0}td{font-size:10pt}}</style></head><body>'+pages.join("")+'</body></html>';
}
export function saveReport(rows:Row[],format:"slides"|"document"){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob([reportFile(rows,format)],{type:"text/html;charset=utf-8"}));
 link.download="business-"+format+".html";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
