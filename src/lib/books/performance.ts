import {collectionsDue} from "./collectionsDue";
import {withTransaction} from "@/lib/db";
import {access,type Scope} from "./service";
import {check,currencies} from "./math";
import {cashier,today} from "./model";
import {report,type ReportData} from "./report";
import {outstanding} from "./balances";

export function comparePeriods(data:ReportData,currency:string,days:number,asOf=today()){
  const offset=(n:number)=>new Date(Date.parse(asOf)-n*86400000).toISOString().slice(0,10);
  const start=offset(days-1),previousStart=offset(2*days-1),previousEnd=offset(days);
  const between=(from:string,to:string)=>({...data,documents:data.documents.filter(d=>{
    const date=d.cost_month||d.issued;
    return d.currency===currency && date>=from && date<=to;
  })});
  const period=between(start,asOf);
  const invoices=data.documents.filter(d=>d.currency===currency&&d.kind==="invoice"&&d.state==="issued");
  const recent=invoices.filter(d=>d.issued>=start&&d.issued<=asOf)
    .sort((a,b)=>b.issued.localeCompare(a.issued)||b.number.localeCompare(a.number)).slice(0,5)
    .map(d=>({id:d.id,number:d.number,issued:d.issued,total:d.total,customer:d.body.contact}));
  const delivered=period.documents.filter(d=>d.kind==="invoice"&&d.state==="issued"&&d.delivery==="delivered");
  const products=new Map<string,{label:string;count:number}>();
  for(const d of delivered){
    const seen=new Set<string>();
    for(const line of d.body.lines){
      const id=line.item||line.name;
      if(!id||seen.has(id))continue;
      seen.add(id);
      products.set(id,{label:line.name||"Unnamed item",count:(products.get(id)?.count??0)+1});
    }
  }
  const top=Array.from(products.entries()).sort((a,b)=>b[1].count-a[1].count).slice(0,5);
  const overdue=invoices.filter(d=>d.due<asOf&&outstanding(d)>0).length;
  const partial=invoices.filter(d=>d.delivery==="partial"&&!("dispatch_closed" in d&&d.dispatch_closed)).length;
  const disputed=invoices.filter(d=>d.disputed).length;
  return {collections:collectionsDue(invoices,currency,asOf),start,asOf,previousStart,previousEnd,t:report(period,currency),all:report(data,currency),
    previous:report(between(previousStart,previousEnd),currency),recent,top,delivered:delivered.length,overdue,partial,disputed};
}

// Keep the snapshot and role boundary used by Books. No logos, account numbers,
// employee records, document attachments or contact directory cross the wire.
export async function performanceSummary(scope:Scope,params:URLSearchParams){
  const currency=params.get("currency")||"NGN",days=Number(params.get("days")||30),branch=params.get("branch")||"";
  check(currencies.includes(currency)&&[7,30,90].includes(days)&&branch.length<=256,"Invalid dashboard filters.");
  return withTransaction(async db=>{
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
    const {role}=await access(db,scope);
    const {rows:[snapshot]}=await db.query(`
      WITH visible AS (
        SELECT id,number,kind,currency,branch,total::float8,paid::float8,credited::float8,state,
          delivery,disputed,due::text,issued::text,cost_month::text,source,body,
          EXISTS(SELECT 1 FROM business_books.dispatch_closures c WHERE c.company=$1 AND c.document=documents.id) AS dispatch_closed
        FROM business_books.documents WHERE company=$1 AND ($2 OR kind<>'payroll')
      )
      SELECT
        ARRAY(SELECT DISTINCT branch FROM visible WHERE branch<>'' ORDER BY branch) branches,
        ARRAY(SELECT row_to_json(d) FROM visible d WHERE currency=$3 AND state='issued' AND ($4='' OR branch=$4)) documents,
        ARRAY(SELECT json_build_object('id',id,'kind',kind) FROM business_books.items WHERE company=$1) items,
        ARRAY(SELECT json_build_object('document',document,'kind',kind,'cost',cost) FROM business_books.movements
          WHERE company=$1 AND kind IN ('deliver','dispatch','customer_return')) movements,
        ARRAY(SELECT json_build_object('document',document,'request',request,'kind',kind,'item',item,'quantity',quantity)
          FROM business_books.fulfilments WHERE company=$1) fulfilments,
        ARRAY(SELECT json_build_object('movement',movement,'resolution',resolution,'amount',amount)
          FROM business_books.return_decisions WHERE company=$1 AND resolution='credit') credits`,
      [scope.company,cashier(role)||role==="approver",currency,branch]);
    const {branches,documents,items,movements,fulfilments,credits}=snapshot;
    return {branches:branches as string[],...comparePeriods({documents,items,movements,fulfilments,operations:{returns:credits}},currency,days)};
  });
}
export type PerformanceSummary=Awaited<ReturnType<typeof performanceSummary>>;
