import type {Desk,Item,Doc} from "./model";
import {outstanding} from "./balances";
import {report} from "./report";

export type Check={item:string;kind:string;origin:string;destination:string;quantity:number;delta:number;cost:number;remaining:number;reference:string;reason:string;created_at:string};
export type Project={id:string;name:string;customer:string;manager:string;starts:string;ends:string;contract:number;budget:number;notes:string;currency:string;closed_at:string|null};
export type Payee={id:string;kind:string;subject:string;actor:string;label:string;state:string};
export type Plan={id:string;document:string;payee:string;state:string;author:string;amount:number;due:string;method:string};
export type Profile={email:string;title:string;branch:string;employment:string;started:string;emergency:string;notes:string};
export type Worker={id:string;full_name:string;department:string;status:string;state:string;version:number;profile?:Profile};
export type Compensation={id:string;employee:string;effective:string;currency:string;salary:number;allowances:number;rate:number};
export type Cycle={id:string;starts:string;ends:string;period:string;due:string;currency:string;frequency:string;state:string;actor:string;available:number;reason?:string};
export type Operations={
 oversight?:import("./intelligence").Oversight;
 people?:import("./incentive").People;
 workers:Worker[];compensation:Compensation[];cycles:Cycle[];
 history:{employee:string;version:number;state:string;created_at:string}[];
 attempts:{document:string;plan:string;outcome:string;created_at:string}[];
 cardExpenses:{id:string;reference:string;amount:number;currency:string;merchant:string;day:string}[];
 checks:Check[];
 projects:Project[];
 budgets:{id:string;month:string;category:string;currency:string;amount:number}[];
 evidence:{id:string;entity:string;kind:string;bytes:number;mime:string;created_at:string}[];
 payees:Payee[];plans:Plan[];
 returns:{movement:string;resolution:string;reference:string;amount:number}[];
 categories:string[];
};
export const categories=["Rent","Salaries","Marketing","Advertising","Transportation","Logistics","Office supplies","Internet","Utilities","Software","Professional fees","Repairs","Travel","Procurement-related costs","Bank charges","Miscellaneous","Operating","Delivery","Direct cost","Reimbursement","Capital","Other"];
export function mainStock(item:Item){
 return item.quantity-Object.values(item.locations??{}).reduce((a,n)=>a+n,0);
}
export function supplierSummary(data:Desk,id:string,currency:string){
 const docs=data.documents.filter(x=>x.contact===id&&x.currency===currency);
 const orders=docs.filter(x=>x.kind==="purchase"&&x.state==="approved");
 const bills=docs.filter(x=>x.kind==="bill"&&x.state==="issued");
 const sum=(list:Doc[],f:(d:Doc)=>number)=>list.reduce((n,d)=>n+f(d),0);
 const today=new Date().toISOString().slice(0,10);
 return {orders,bills,total:sum(orders,d=>d.total),paid:sum(bills,d=>d.paid),open:sum(bills,outstanding),
   overdue:sum(bills.filter(x=>x.due<today),outstanding),active:orders.filter(x=>!x.closed_at).length,
   payments:data.payments.filter(p=>bills.some(d=>d.id===p.document))};
}
export function budgetSummary(data:Desk,month:string,currency:string){
 const docs=data.documents.filter(x=>x.kind==="expense"&&x.currency===currency&&(x.cost_month||x.issued).startsWith(month)&&x.state!=="rejected");
 const budgets=data.operations?.budgets.filter(x=>x.currency===currency&&x.month.startsWith(month))??[];
 const names=new Set([...budgets.map(b=>b.category),...docs.map(x=>x.body.category!)]);
 return Array.from(names).map(category=>{
  const budget=budgets.find(b=>b.category===category)?.amount;
  const list=docs.filter(x=>x.body.category===category);
  const spend=(state:string)=>list.filter(x=>x.state===state).reduce((n,d)=>n+d.total,0);
  const approved=spend("issued"),pending=spend("pending");
  return {category,budget,approved,pending,remaining:budget===undefined?null:budget-approved};
 });
}
export function projectSummary(data:Desk,p:Project){
 const docs=data.documents.filter(d=>d.project===p.name&&d.currency===p.currency);
 const r=report(data,p.currency,p.name);
 const used=r.stockCost+r.billCost+r.expenses+r.commission;
 const incomplete=docs.some(d=>d.state==="pending"||d.disputed||
   d.kind==="invoice"&&d.state==="issued"&&d.delivery!=="delivered"||
   d.kind==="purchase"&&d.state==="approved"&&!docs.some(x=>x.kind==="bill"&&x.source===d.id&&x.state==="issued"));
 return {...r,docs,remaining:p.budget-used,margin:r.netSales?100*r.gross/r.netSales:null,
   payments:data.payments.filter(x=>docs.some(d=>d.id===x.document)),estimated:!p.closed_at||incomplete||r.receivable>0};
}

export function cycleSummary(data:Desk,c:Cycle){
 const docs=data.documents.filter(d=>d.payroll_cycle===c.id);
 const entries=docs.map(d=>({d,p:data.operations?.plans.find(p=>p.document===d.id)}));
 const total=docs.reduce((s,d)=>s+d.total,0),confirmed=entries.filter(r=>r.p?.state==="confirmed"),
   failed=entries.filter(r=>r.p?.state==="failed"),pending=entries.filter(r=>r.p?.state==="pending");
 const status=c.state!=="approved"?c.state:docs.length&&confirmed.length===docs.length?"completed":pending.length?"processing":
   failed.length?(confirmed.length?"partially successful":"failed"):"approved";
 return {status,total,entries,failed,confirmed,pending,settled:confirmed.reduce((s,x)=>s+x.d.total,0)};
}
