import type {Desk} from "./model";
import {adjusted,outstanding} from "./balances";
import {recognised} from "./report";
export const accounts=["Cash","Bank","Equipment","Prepayments","Accruals","Loans","Owner capital","Drawings","Other income","General expenses","Depreciation","Accumulated depreciation"];
export type Adjustment={id:string;currency:string;debit:string;credit:string;amount:number;memo:string;created_at:string};
type Line={ref:string;date:string;account:string;debit:number;credit:number;memo:string};
export function journal(data:Desk,currency:string,manual:Adjustment[]){
 const lines:Line[]=[],issues:string[]=[],balances=new Map<string,number>();
 const sum=(list:number[])=>list.reduce((a,b)=>a+b,0);
 function post(ref:string,date:string,account:string,value:number,memo:string){
   if(value===0)return;
   if(!Number.isSafeInteger(value))throw Error("Check posting amount");
   const total=(balances.get(account)??0)+value;
   if(!Number.isSafeInteger(total))throw Error("Check account total");
   balances.set(account,total);
   lines.push({ref,date:new Date(date).toISOString().slice(0,10),account,debit:Math.max(value,0),credit:Math.max(-value,0),memo});
 }
 let ar=0,ap=0,cash=0;
 for(const d of data.documents){
   if(d.currency!==currency||d.state!=="issued"||!["invoice","bill","expense","payroll"].includes(d.kind))continue;
   const sale=d.kind==="invoice",control=sale?"Receivables":"Payables",sign=sale?1:-1;
   const entry=(account:string,v:number)=>post(d.number,d.issued,account,v,d.body.contact);
   const credits=data.credits.filter(c=>c.document===d.id);
   const paid=data.payments.filter(p=>p.document===d.id);
   const refunds=data.refunds.filter(r=>r.document===d.id);
   const received=sum(paid.filter(p=>!p.reversed_at).map(p=>p.amount))-sum(refunds.map(r=>r.amount));
   if(received!==d.paid)issues.push(d.number+" · payments differ from paid amount");
   if(sum(credits.map(c=>c.reverses?-Math.abs(c.amount):c.amount))!==(d.credited??0))issues.push(d.number+" · check credit notes");
   if(d.disputed)issues.push(d.number+" · open dispute");
   if(d.paid+(d.credited??0)>d.total){issues.push(d.number+" · overallocated");continue;}
   const due=outstanding(d);
   if(sale)ar+=due;else ap+=due;
   cash+=sign*d.paid;
   entry(control,sign*d.total);
   if(sale){
     const net=adjusted(d),earned=recognised(data,d).beforeTax;
     entry("Sales",-earned);entry("Deferred revenue",earned-net.beforeTax);entry("Output tax",-net.tax);
     entry("Credit allocation",-(d.credited??0));
     for(const c of credits){
       const v=c.reverses?-Math.abs(c.amount):c.amount;
       post(c.number,c.created_at,control,-v,d.number);post(c.number,c.created_at,"Credit allocation",v,d.number);
     }
   }else if(d.kind==="bill"){
     const stock=(d.body.lines??[]).filter(l=>data.items.some(x=>x.id===l.item&&x.kind==="stock")).reduce((n,l)=>n+l.price*l.quantity-l.discount,0);
     entry("Goods received clearing",stock);entry("Purchases",d.total-stock);
   }else entry(d.kind==="payroll"?"Wages":d.body.category==="Capital"?"Equipment":"General expenses",d.total);
   function settle(ref:string,date:string,value:number){
     post(ref,date,"Cash",sign*value,d.number);post(ref,date,control,-sign*value,d.number);
   }
   for(const p of paid){settle(p.receipt_no,p.created_at,p.amount);if(p.reversed_at)settle(p.receipt_no,p.reversed_at,-p.amount);}
   for(const r of refunds)settle(r.number,r.created_at,-r.amount);
 }
 for(const m of data.movements){
   const doc=data.documents.find(d=>d.id===m.document);
   if(doc?.currency!==currency)continue;
   if(["receive","receipt","supplier_return"].includes(m.kind)){
     post(doc.number,m.created_at,"Inventory",m.cost,m.kind);
     post(doc.number,m.created_at,"Goods received clearing",-m.cost,m.kind);continue;
   }
   if(!["deliver","dispatch","customer_return"].includes(m.kind))continue;
   post(doc.number,m.created_at,"Inventory",m.cost,m.kind);
   post(doc.number,m.created_at,"Cost of sales",-m.cost,m.kind);
 }
 const balance=(k:string)=>balances.get(k)??0;
 const stock=data.items.filter(i=>i.kind==="stock"&&i.currency===currency).reduce((n,i)=>n+i.valuation,0);
 if(stock!==balance("Inventory"))issues.push("Inventory differs from item valuations");
 if(balance("Goods received clearing"))issues.push("Check unbilled receipts or goods still due");
 if(balance("Cash")!==cash)issues.push("Check net cash receipts");
 if(balance("Receivables")!==ar)issues.push("Receivables differ from open invoices");
 if(balance("Payables")!==-ap)issues.push("Payables differ from unpaid obligations");
 for(const a of manual.filter(x=>x.currency===currency)){
   post(a.id,a.created_at,a.debit,a.amount,a.memo);post(a.id,a.created_at,a.credit,-a.amount,a.memo);
 }
 const debit=sum(lines.map(x=>x.debit)),credit=sum(lines.map(x=>x.credit));
 if(!Number.isSafeInteger(debit)||debit!==credit)issues.push("Trial balance mismatch");
 const total=(...names:string[])=>sum(names.map(balance));
 const income=-total("Sales","Other income")||0;
 const expenses=total("Purchases","Cost of sales","Wages","General expenses","Depreciation");
 const profit=income-expenses;
 const assets=total("Cash","Bank","Equipment","Prepayments","Receivables","Inventory","Accumulated depreciation");
 const liabilities=-total("Accruals","Loans","Payables","Output tax","Deferred revenue","Goods received clearing")||0;
 const equity=profit-total("Owner capital","Drawings");
 if(assets!==liabilities+equity)issues.push("Assets differ from liabilities plus equity");
 return {income,expenses,profit,assets,liabilities,equity,lines:lines.sort((a,b)=>b.date.localeCompare(a.date)),balances:[...balances],issues,debit,credit};
}

type RecordLine={reference:string;day:string;currency:string;amount:number;reversed?:boolean};
export function compareStatement(lines:RecordLine[],books:RecordLine[]){
 const byRef=(rows:RecordLine[])=>{
   const map=new Map<string,RecordLine[]>();
   for(const row of rows){const group=map.get(row.reference)??[];group.push(row);map.set(row.reference,group);}
   return map;
 };
 const statement=byRef(lines),ledger=byRef(books);
 const result=lines.map(x=>{
   const matches=ledger.get(x.reference)??[],p=matches[0];
   const status=statement.get(x.reference)!.length>1?"Duplicate statement reference":matches.length>1?"Ambiguous book reference":!p?"Missing from books":p.reversed?"Reversed":x.currency!==p.currency?"Currency mismatch":Math.sign(x.amount)!==Math.sign(p.amount)?"Wrong direction":x.amount!==p.amount?"Amount mismatch":x.day!==p.day?"Date mismatch":"Matched";
   return {...x,status,book:p?.amount};
 });
 for(const b of books)if(!b.reversed&&!statement.has(b.reference))result.push({...b,status:"Missing from statement",book:b.amount,amount:0});
 return result;
}
