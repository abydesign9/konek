import Link from "next/link";
import {DashboardTabs} from "./ui";
import {txnTypeLabel} from "@/lib/format";
import type {Range} from "@/lib/admin/metrics";
import {ranges, breakdown, total, type Slice} from "@/lib/admin/performance";
export {ranges, report, comparison, period} from "@/lib/admin/performance";
export function ExecutiveOverview({rows,range,previous}:{rows:Slice[];range:Range;previous:ReturnType<typeof total>}){
 return <>
  <div className="rv-head">
   <div><h1>Sales overview</h1>
   <p>NGN · {ranges[range]} · {new Date().toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})} UTC</p>
   <p>Internal records only. External settlement and cost feeds unavailable.</p></div>
   <RangePicker url="/admin/dashboard" range={range}/>
  </div>
  <DashboardTabs active="executive"/>
  <Metrics previous={previous} mode="overview" rows={rows} range={range}/>
  <SalesComposition rows={rows} range={range}/>
  <Trend rows={rows} range={range}/>
 </>;
}
export function RangePicker({url,range}:{url:string;range:Range}){
 return <nav aria-label="Report period" className="rv-links">{Object.entries(ranges).map(([key,label])=><Link key={key} aria-current={range===key?"page":undefined} href={url+"?range="+key}>{label}</Link>)}</nav>
}
export const cash=(n:number)=>"₦"+(n/100).toLocaleString("en-NG",{maximumFractionDigits:2});
const percent=(n:number,d:number)=>d?(100*n/d).toFixed(2)+"%":"—";
const average=(n:number,d:number)=>d?cash(Math.round(n/d)):"—";
export function Metrics({rows,range,mode,previous}:{previous:ReturnType<typeof total>;rows:Slice[];range:Range;mode:"overview"|"fees"|"products"}){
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
 const comparisonRows:[string,number,number,boolean][]=mode==="fees"?
  [["Gross fees",t.fees,previous.fees,true],["Deliveries",t.ok,previous.ok,false]]:
  [["Delivered sales",t.sales,previous.sales,true],["Transactions",t.orders,previous.orders,false],["Failed",t.failed,previous.failed,false]];
 return <><div className="rv-metrics">{cards.map(([title,value,description,url])=><Link key={title} href={url}>{title}<strong>{value}</strong><small>{description}</small></Link>)}</div>
  <section className="rv-surface my-4"><h2>Compared with the preceding period</h2>
   <p className="rv-basis">Equal duration immediately before this period · NGN</p>
   {comparisonRows.map(([label,current,prior,isMoney])=>{
    const format=(value:number)=>isMoney?cash(value):value.toLocaleString("en-NG");
    return <div className="rv-spread rv-fact" key={label}><span>{label}</span>
      <span>{format(prior)} → {format(current)}</span>
      <b>{current===prior?"No change":(current>prior?"+":"−")+format(Math.abs(current-prior))}</b></div>;
   })}
  </section></>;
}
export function SalesComposition({rows,range}:{rows:Slice[];range:Range}){
 const t=total(rows);
 const products=breakdown(rows,"product","sales").filter(p=>p.ok>0);
 const base="/admin/dashboard/transactions?range="+range+"&status=delivered";
 return <div className="rv-account-grid mb-5">
  <section className="rv-surface">
   <div className="rv-spread"><h2>Sales by product</h2><Link href={"/admin/dashboard/gmv?range="+range}>All products →</Link></div>
   {products.length===0&&<p className="rv-basis">No deliveries in this period.</p>}
   {products.slice(0,5).map((p,i)=><div className="rv-bar" key={p.name}>
    <Link className="rv-spread" href={base+"&product="+encodeURIComponent(p.name)}>
     <span>{txnTypeLabel(p.name)}</span><b>{cash(p.sales)}</b></Link>
    <div><i data-tone={i%4} style={{width:(t.sales?Math.max(0,Math.min(100,p.sales*100/t.sales)):0)+"%"}}/></div>
   </div>)}
  </section>
  <section className="rv-surface">
   <div className="rv-spread"><h2>Fee breakdown</h2><Link href={"/admin/dashboard/revenue?range="+range}>Details →</Link></div>
   {[["Gross fees",cash(t.fees)],["Fee per delivery",average(t.fees,t.ok)],["Effective fee rate",percent(t.fees,t.sales)],["Average sale",average(t.sales,t.ok)]].map(([label,value])=>
    <div key={label} className="rv-spread rv-fact"><span>{label}</span><b>{value}</b></div>)}
   <p className="rv-basis">Delivered NGN orders only. Fees exclude provider costs.</p>
  </section>
 </div>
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
