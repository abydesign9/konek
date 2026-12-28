import Link from "next/link";
import {txnTypeLabel} from "@/lib/format";
import type {Range} from "@/lib/admin/metrics";
import {ranges, breakdown, total, type Slice} from "@/lib/admin/performance";
export {ranges, report, period} from "@/lib/admin/performance";
export function RangePicker({url,range}:{url:string;range:Range}){
 return <nav aria-label="Report period" className="rv-links">{Object.entries(ranges).map(([key,label])=><Link key={key} aria-current={range===key?"page":undefined} href={url+"?range="+key}>{label}</Link>)}</nav>
}
export const cash=(n:number)=>"₦"+(n/100).toLocaleString("en-NG",{maximumFractionDigits:2});
const percent=(n:number,d:number)=>d?(100*n/d).toFixed(2)+"%":"—";
const average=(n:number,d:number)=>d?cash(Math.round(n/d)):"—";
export function Metrics({rows,range,mode}:{rows:Slice[];range:Range;mode:"overview"|"fees"|"products"}){
 const t=total(rows),orders="/admin/dashboard/transactions?range="+range,success=orders+"&status=delivered";
 const cards=mode==="fees"?[
 ["Gross fees",cash(t.fees),"Recorded on deliveries",success],["Effective fee rate",percent(t.fees,t.sales),"Fees ÷ delivered sales",success],
 ["Fee per delivery",average(t.fees,t.ok),t.ok+" deliveries",success],["Net revenue","Unavailable","Provider costs missing","/admin/dashboard/finance"]
 ]:[
 ["Delivered sales",cash(t.sales),t.ok+" successful orders",success],
 mode==="products"?["Average sale",average(t.sales,t.ok),"Per delivery",success]:["Fee revenue",cash(t.fees),"Recorded gross fees","/admin/dashboard/revenue?range="+range],
 ["Transactions",t.orders.toLocaleString(),t.failed+" failed",orders],
 ["Success rate",percent(t.ok,t.orders),t.ok+" of "+t.orders+" attempts",orders]
 ];
 return <div className="rv-metrics">{cards.map(([title,value,description,url])=><Link key={title} href={url}>{title}<strong>{value}</strong><small>{description}</small></Link>)}</div>
}
export function Trend({rows,fees=false,range}:{rows:Slice[];fees?:boolean;range:Range}){
 const points=Array.from(new Set(rows.map(x=>x.day)),day=>({day,...total(rows.filter(r=>r.day===day))}));
 const key=fees?"fees":"sales",max=Math.max(1,...points.map(x=>x[key]));
 return <section className="rv-panel mb-5"><h2>{fees?"Recorded fees":"Delivered sales"} by trading day</h2>
 {!points.length?<p>No orders recorded for this period.</p>:<>
 <div className="flex h-36 items-end gap-1 border-b border-indigo/10">{points.map(p=><Link key={p.day} className="flex h-full min-w-0 flex-1 flex-col justify-end hover:opacity-70" aria-label={p.day+" "+cash(p[key])} title={p.day+" · "+cash(p[key])} href={"/admin/dashboard/transactions?status=delivered&range="+range+"&day="+p.day}><span className="mx-auto w-full max-w-14 rounded-t-md bg-raviion-green" style={{height:Math.max(1,100*p[key]/max)+"%"}}/></Link>)}</div>
 <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-text-secondary"><span>{points[0].day}</span><span>Peak {cash(Math.max(...points.map(x=>x[key])))}</span><span>{points.at(-1)?.day}</span></div></>}
 </section>
}
export function Contributions({rows,range,byDay=false}:{rows:Slice[];range:Range;byDay?:boolean}){
 const t=total(rows);
 const items=breakdown(rows,byDay?"day":"product","fees");
 const href="/admin/dashboard/revenue?range="+range;
 return <section className="rv-panel">
  <div className="flex flex-wrap items-center justify-between gap-3">
    <h2>Fee contribution</h2>
    <nav className="rv-links" aria-label="Fee grouping">
      <Link href={href} aria-current={!byDay?"page":undefined}>By product</Link>
      <Link href={href+"&group=day"} aria-current={byDay?"page":undefined}>By day</Link>
    </nav>
  </div>
  {!items.length&&<p>No transactions for this period.</p>}
  {items.map(p=><Link key={p.name} className="grid grid-cols-2 gap-2 border-t border-indigo/10 py-4 text-sm sm:grid-cols-4"
    href={"/admin/dashboard/transactions?status=delivered&range="+range+"&"+(byDay?"day":"product")+"="+encodeURIComponent(p.name)}>
    <b>{byDay?p.name:txnTypeLabel(p.name)}</b><strong>{cash(p.fees)}</strong>
    <span>{percent(p.fees,t.fees)} of fees</span><span>Rate {percent(p.fees,p.sales)}</span>
  </Link>)}
 </section>
}

export function ExportForm({range,view}:{range:Range;view:"sales"|"fees"|"daily"}){
 return <form method="post" action="/api/admin/performance-export" className="my-4 flex flex-wrap items-center gap-2 text-sm">
  <input type="hidden" name="range" value={range}/><input type="hidden" name="view" value={view}/>
  <input name="reason" required minLength={5} maxLength={160} className="min-w-0 rounded-xl border p-3" placeholder="Reason for export" aria-label="Reason for export"/>
  <button className="rv-action">Export CSV</button>
 </form>
}
