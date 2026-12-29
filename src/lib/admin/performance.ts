import {query} from "@/lib/db";
import {SPEND_TYPES,rangeBounds,type Range} from "@/lib/admin/metrics";
export const ranges={today:"Today",yesterday:"Yesterday",week:"Last 7 days",mtd:"Month to date"};
export function period(v?:string): Range {return v==="today"||v==="week"||v==="yesterday"?v:"mtd"}
export type Slice={product:string;day:string;orders:string;ok:string;sales:string;fees:string;failed:string};
export async function report(range:Range) {
 return (await comparison(range)).rows;
}
export async function comparison(range:Range) {
 const {from,to}=rangeBounds(range);
 const {rows}=await query<Slice & {current_period:boolean}>(`SELECT created_at>=${from} AS current_period,type AS product,to_char(created_at,'YYYY-MM-DD') AS day,
 count(*) AS orders,count(*) FILTER (WHERE status='delivered') AS ok,
 count(*) FILTER (WHERE status='failed') AS failed,
 coalesce(sum(amount_minor) FILTER(WHERE status='delivered'),0) AS sales,
 coalesce(sum(fee_minor) FILTER(WHERE status='delivered'),0) AS fees
 FROM transactions WHERE currency='NGN' AND type=ANY($1::text[]) AND created_at>=(${from})-((${to})-(${from})) AND created_at<${to}
 GROUP BY 1,2,3 ORDER BY 3,2`,[SPEND_TYPES]);
 return {rows:rows.filter(r=>r.current_period),previous:total(rows.filter(r=>!r.current_period))};
}
export function total(rows:Slice[]){
 const sum=(key:"orders"|"sales"|"fees"|"ok"|"failed")=>rows.reduce((n,x)=>n+Number(x[key]),0);
 return {orders:sum("orders"),sales:sum("sales"),fees:sum("fees"),ok:sum("ok"),failed:sum("failed")};
}

export function breakdown(rows:Slice[], key:"product"|"day",sort:"orders"|"fees"|"sales"|"failed"){
 const grouped=new Map<string,Slice[]>();
 for(const row of rows){
  const group=grouped.get(row[key])??[];
  group.push(row);
  grouped.set(row[key],group);
 }
 return Array.from(grouped,([name,items])=>({name,...total(items)}))
   .sort((a,b)=>key==="day"?b.name.localeCompare(a.name):b[sort]-a[sort]||a.name.localeCompare(b.name));
}
