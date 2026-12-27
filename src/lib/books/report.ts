import {commission,integer} from "./math";
import {today,type Desk,type Doc} from "./model";
export function report(data:Desk,currency:string,project="",branch=""){
  const docs=data.documents.filter(d=>d.currency===currency&&(!project||d.project===project)&&(!branch||d.branch===branch));
  const issued=docs.filter(d=>d.state==="issued");
  const invoices=issued.filter(d=>d.kind==="invoice");
  const delivered=invoices.filter(d=>d.delivery==="delivered");
  const expense=issued.filter(d=>d.kind==="expense");
  const sum=(list:Doc[],f:(d:Doc)=>number)=>list.reduce((s,d)=>integer(s+f(d),Number.MAX_SAFE_INTEGER),0);
  const open=(d:Doc)=>d.total-d.paid;
  const paid=(d:Doc)=>d.paid;
  const costs=expense.filter(d=>d.body.category!=="Capital");
  const billCost=sum(issued.filter(d=>d.kind==="bill"),d=>d.body.lines.reduce((s,l)=>{
    const i=data.items.find(p=>p.id===l.item);
    return s+(i?.kind!=="stock"?l.quantity*l.price-l.discount:0);
  },0));
  const stockCost=data.movements.filter(m=>m.kind==="deliver"&&delivered.some(d=>d.id===m.document)).reduce((s,m)=>s-m.cost,0);
  const netSales=sum(delivered,d=>d.body.net+d.body.delivery+d.body.extra);
  const direct=sum(costs.filter(d=>["Delivery","Direct cost"].includes(d.body.category||"")),d=>d.total);
  const gross=netSales-stockCost-billCost-direct;
  const earned=sum(delivered,d=>commission(d.body.net,d.body.commission,d.paid,d.total).earned);
  const outgoing=issued.filter(d=>d.kind!=="invoice");
  return {invoiced:sum(invoices,d=>d.total),received:sum(invoices,paid),receivable:sum(invoices,open),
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
