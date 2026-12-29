import {adjusted,outstanding} from "./balances";
import {integer,portion} from "./math";
import {today,type Desk,type Doc} from "./model";
// Use cumulative line boundaries, so a partial dispatch never recognises the
// undispatched balance and the last unit absorbs only its own rounding residual.
export type ReportData=Pick<Desk,"documents"|"movements"|"fulfilments"> & {
 items:Pick<Desk["items"][number],"id"|"kind">[];
 operations?:Pick<NonNullable<Desk["operations"]>,"returns">;
};
export function recognised(data:ReportData,d:Doc){
 const sale=adjusted(d);
 const lines=d.body.lines||[];
 let cursor=0;
 const byLine=lines.map(l=>{
   const raw=l.price*l.quantity-l.discount,next=cursor+raw;
   const net=d.body.subtotal?portion(sale.net,next,d.body.subtotal)-portion(sale.net,cursor,d.body.subtotal):0;
   cursor=next;
   const sent=(data.fulfilments||[]).filter(x=>x.document===d.id&&x.item===l.item&&x.kind==="dispatch").reduce((n,x)=>n+x.quantity,0);
   return d.delivery==="delivered"?net:d.delivery==="partial"?portion(net,Math.min(sent,l.quantity),l.quantity):0;
 });
 const beforeTax=d.delivery==="delivered"?sale.beforeTax:byLine.reduce((n,x)=>n+x,0);
 const earned=d.delivery==="delivered"?sale.incentive.earned:sale.beforeTax?portion(sale.incentive.earned,beforeTax,sale.beforeTax):0;
 return {beforeTax,byLine,earned};
}
export function report(data:ReportData,currency:string,project="",branch=""){
  const docs=data.documents.filter(d=>d.currency===currency&&(!project||d.project===project)&&(!branch||d.branch===branch));
  const issued=docs.filter(d=>d.state==="issued");
  const invoices=issued.filter(d=>d.kind==="invoice");
  const delivered=invoices.filter(d=>["delivered","partial"].includes(d.delivery));
  const expense=issued.filter(d=>d.kind==="expense");
  const sum=(list:Doc[],f:(d:Doc)=>number)=>list.reduce((s,d)=>integer(s+f(d),Number.MAX_SAFE_INTEGER),0);
  const open=outstanding;
  const paid=(d:Doc)=>d.paid;
  const costs=expense.filter(d=>d.body.category!=="Capital");
  const billCost=sum(issued.filter(d=>d.kind==="bill"),d=>supplierCost(data,d));
  const eligible=new Set(delivered.map(d=>d.id));
 const stockCost=data.movements.filter(m=>["deliver","dispatch","customer_return"].includes(m.kind)&&eligible.has(m.document)).reduce((s,m)=>s-m.cost,0);
  const sales=new Map(delivered.map(d=>[d.id,recognised(data,d)]));
  const netSales=sum(delivered,d=>sales.get(d.id)!.beforeTax);
  const direct=sum(costs.filter(d=>["Delivery","Direct cost"].includes(d.body.category||"")),d=>d.total);
  const gross=netSales-stockCost-billCost-direct;
  const earned=sum(delivered,d=>sales.get(d.id)!.earned);
  const outgoing=issued.filter(d=>d.kind!=="invoice");
  return {credits:sum(invoices,d=>d.credited??0),invoiced:sum(invoices,d=>d.total),received:sum(invoices,paid),receivable:sum(invoices,open),
    overdue:sum(invoices.filter(d=>d.due<today()),open),payable:sum(outgoing,open),paidOut:sum(outgoing,paid),
    netSales,stockCost,billCost,direct,gross,expenses:sum(costs,d=>d.total),commission:earned,
    contribution:gross-earned-(sum(costs,d=>d.total)-direct),cash:sum(invoices,paid)-sum(outgoing,paid)};
}
export function csv(rows:(string|number)[][]){
  return rows.map(row=>row.map(cell=>{
    const s=String(cell);
    return '"'+(typeof cell==="string"&&/^\s*[=+@-]/.test(s)?"'":"")+s.replaceAll('"','""')+'"';
  }).join(",")).join("\r\n");
}

// Only outstanding, issued invoices are aged. Use calendar dates in UTC.
export function aging(docs:Doc[],currency:string,asOf=today()){
 const buckets=[0,0,0,0,0];
 for(const d of docs){
   if(d.currency!==currency||d.kind!=="invoice"||d.state!=="issued"||!outstanding(d))continue;
   const days=(Date.parse(asOf)-Date.parse(d.due))/86400000;
   const index=days<=0?0:days<=30?1:days<=60?2:days<=90?3:4;
   buckets[index]=integer(buckets[index]+outstanding(d),Number.MAX_SAFE_INTEGER);
 }
 return buckets;
}

// Attribute only the costs linked to this sale. Purchase totals are commitments,
// while issued bills for non-stock lines and dispatch costs enter the margin.
export function orderResult(data:Desk,order:Doc){
 const invoice=data.documents.find(d=>d.kind==="invoice"&&d.source===order.id&&d.state==="issued");
 const purchases=new Set(data.documents.filter(d=>d.order_id===order.id&&d.kind==="purchase"&&d.state==="approved").map(d=>d.id));
 const bills=data.documents.filter(d=>d.kind==="bill"&&d.state==="issued"&&purchases.has(d.source));
 const expenses=data.documents.filter(d=>d.kind==="expense"&&d.order_id===order.id&&d.state!=="rejected");
 const direct=expenses.filter(d=>d.state==="issued"&&["Delivery","Direct cost"].includes(d.body.category??""))
   .reduce((n,d)=>integer(n+d.total,Number.MAX_SAFE_INTEGER),0);
 const delivered=invoice?.delivery==="delivered";
 const stock=data.movements.filter(m=>m.document===invoice?.id&&["dispatch","customer_return"].includes(m.kind)).reduce((n,m)=>n-m.cost,0);
 const services=bills.reduce((n,bill)=>n+supplierCost(data,bill),0);
 const sale=invoice?recognised(data,invoice):null;
 const revenue=sale?.beforeTax??0,earned=sale?.earned??0;
 const gross=revenue-stock-services-direct;
 return {expenses,direct,delivered,stock,services,revenue,earned,gross,contribution:gross-earned};
}

function supplierCost(data:ReportData,bill:Doc){
 const lines=bill.body.lines.filter(l=>data.items.find(i=>i.id===l.item)?.kind!=="stock");
 const credits=(data.operations?.returns??[]).filter(r=>r.resolution==="credit"&&data.fulfilments?.some(f=>
   f.document===bill.source&&f.request===r.movement&&lines.some(l=>l.item===f.item))).reduce((n,r)=>n+r.amount,0);
 return bill.body.delivery+lines.reduce((n,l)=>n+l.price*l.quantity-l.discount,0)-credits;
}
