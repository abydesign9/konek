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
  '@media(max-width:700px){tr{display:grid;grid-template-columns:1fr 1fr}td{max-width:none}}@media print{section{min-height:auto;padding:1em;margin:0}td{font-size:10pt}}</style></head><body>'+pages.join("")+'</section></body></html>';
}
export function saveReport(rows:Row[],format:"slides"|"document"){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(new Blob([reportFile(rows,format)],{type:"text/html;charset=utf-8"}));
 link.download="business-"+format+".html";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

import type {Doc} from "./model";
import {money} from "./math";

// Generate a standalone document. No application state or hidden internal rows.
export function buyerInvoice(d:Doc){
 if(d.kind!=="invoice"||d.state!=="issued")throw Error("Choose an issued invoice.");
 const b=d.body;
 const fmt=(n:number)=>escape(money(n,d.currency));
 const line=(label:string,n:number)=>'<div><span>'+label+'</span><b>'+fmt(n)+'</b></div>';
 const rows=b.lines.map(x=>'<tr><td>'+escape(x.name)+(x.description?'<small>'+escape(x.description)+'</small>':'')+
   (x.discount?'<small>Less '+fmt(x.discount)+'</small>':'')+'</td><td>'+escape(x.quantity)+' '+escape(x.unit||'')+
   '</td><td>'+fmt(x.price)+'</td><td>'+fmt(x.quantity*x.price-x.discount)+'</td></tr>').join("");
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
 <title>Invoice `+escape(d.number)+`</title><style>
 @page{size:A4;margin:15mm}*{box-sizing:border-box}body{font:14px/1.5 system-ui;color:#191a32;max-width:180mm;margin:auto;padding:4%;overflow-wrap:anywhere}
 header{border-top:5px solid #584cde;padding:16px 0}h1{font-size:23px;margin:0}strong{color:#584cde}
 table{border-collapse:collapse;table-layout:fixed;width:100%;margin:22px 0;font-size:13px}
 thead{display:table-header-group}th,td{padding:7px 4px;text-align:right;vertical-align:top;border-bottom:1px solid #ddd}
 th:first-child,td:first-child{text-align:left;width:40%}th:nth-child(2){width:14%}small{display:block;color:#505574}
 tr,section,aside{break-inside:avoid;page-break-inside:avoid}section div{display:flex;justify-content:space-between;gap:12px;padding:4px}
 section div:last-child{border-top:2px solid #584cde;font-size:17px;font-weight:bold}aside{white-space:pre-wrap;margin-top:18px}
 @media print{body{padding:0}}@media screen and (max-width:480px){table{font-size:11px}th,td{padding:6px 2px}}
 </style></head><body><header><strong>INVOICE · `+escape(d.number)+`</strong><h1>`+escape(b.brand||b.company)+
 (b.company&&b.brand&&b.brand!==b.company?'</h1>'+escape(b.company):'</h1>')+'</header>Issued '+escape(d.issued||"")+' · Due '+escape(d.due||"")+
 '<table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>'+rows+'</tbody></table><section>'+
 line("Subtotal",b.subtotal)+(b.discount?line("Discount",-b.discount):"")+(b.tax?line("Tax",b.tax):"")+(b.delivery?line("Delivery",b.delivery):"")+(b.extra?line("Other charges",b.extra):"")+
 line("Total",d.total)+(d.credited?line("Credit notes",-d.credited):"")+line("Paid",d.paid)+line("Balance due",Math.max(0,d.total-d.paid-(d.credited||0)))+
 (b.paymentTerms?'<aside><strong>Payment instructions</strong><br>'+escape(b.paymentTerms)+'</aside>':'')+
 (b.footer?'<aside>'+escape(b.footer)+'</aside>':'')+'</section></body></html>';
}

export function quoteHistory<T extends {id:string;source:string;kind:string;contact:string;currency:string}>(current:T,records:T[]){
 const versions=records.filter(d=>d.kind==="quote"&&d.contact===current.contact&&d.currency===current.currency);
 const byId=new Map(versions.map(v=>[v.id,v])),next=new Map(versions.filter(v=>v.source).map(v=>[v.source,v]));
 const result=[current],seen=new Set([current.id]);
 for(let v=byId.get(current.source);v&&!seen.has(v.id);v=byId.get(v.source)){
  result.push(v);seen.add(v.id);
 }
 result.reverse();
 for(let v=next.get(current.id);v&&!seen.has(v.id);v=next.get(v.id)){
  result.push(v);seen.add(v.id);
 }
 return result;
}
