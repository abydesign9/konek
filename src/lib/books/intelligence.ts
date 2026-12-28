import {today,type Desk,type Doc} from "./model";
import {outstanding} from "./balances";
import {report,recognised} from "./report";
import {integer,portion} from "./math";

export const units=["Branch","Department","Cost centre","Warehouse"];
export const groups=["Sales","Payments","Expenses","Payroll","Stock","Approvals","Cards","Suppliers"];
export type Oversight={
 profiles?:{id:string;name:string;permissions:string[]}[];
 members?:{id:string;name:string;role:string;profile:string|null;version:number}[];
 closures?:{document:string;reason:string;units:Record<string,number>;created_at:string}[];
 followUps?:{id:string;document:string;day:string;subject:string;completed_at:string|null}[];
 history?:{event:string;label:string;category:string;destination:string;read_at:string}[];
 views?:{branch:string;layout:string;version:number;muted:string[]}[];
 units:{id:string;kind:string;name:string;manager:string|null;archived:boolean;version:number}[];
 inbox:{muted:string[];seen:string[];revision:number};
 lines:{id:string;reference:string;actor:string;currency:string;day:string;amount:number;direction:string}[];
 exceptions:{line:string;reviewer:string;reason:string;status:string;version:number;created_at:string}[];
};
export function reconciliation(data:Desk){
 const ops=data.operations!,out=ops.oversight!;
 const events=data.payments.flatMap(p=>{
   const d=data.documents.find(x=>x.id===p.document);
   return d?[{reference:p.reference,currency:d.currency,amount:p.amount,direction:d.kind==="invoice"?"In":"Out",reversed:!!p.reversed_at}]:[];
 });
 events.push(...data.refunds.flatMap(r=>{
   const d=data.documents.find(x=>x.id===r.document);
   return d?[{reference:r.reference,currency:d.currency,amount:r.amount,direction:"Out",reversed:false}]:[];
 }));
 return out.lines.map(line=>{
   const match=(x:{currency:string;reference:string})=>x.currency===line.currency&&x.reference.trim().toUpperCase()===line.reference;
   const matched=events.filter(match),last=out.exceptions.find(x=>x.line===line.id);
   const status=matched.length>1||out.lines.filter(match).length>1?"Duplicate":!matched.length?"Unmatched":
    matched[0].reversed?"Reversed":matched[0].direction!==line.direction?"Unmatched":matched[0].amount===line.amount?"Matched":"Partially matched";
   return {line,last,status,observed:matched.length===1?matched[0].amount:null};
 });
}
export function alerts(data:Desk,day=today()){
 const ops=data.operations!,saved=ops.oversight!.inbox;
 const rows=new Map<string,{id:string;group:string;title:string;read:boolean;view:string}>();
 function add(group:string,id:string,title:string,view:string,branch?:string){
   const unit=branch&&ops.oversight!.units.find(x=>x.kind==="Branch"&&x.name===branch&&!x.archived);
   const prefs=unit&&ops.oversight!.views?.find(v=>v.branch===unit.id);
   if(!(prefs||saved).muted.includes(group))rows.set(id,{id,group,title,view,read:saved.seen.includes(id)});
 }
 for(const d of data.documents){
   const n=d.number+" · ";
   if(d.kind==="invoice"){
     if(d.state==="issued"&&outstanding(d))for(const task of ops.oversight!.followUps||[]){
       if(!task.completed_at&&task.document===d.id&&task.day<=day)add("Sales","task"+task.id,n+"Follow up · "+task.day,"Sales",d.branch);
     }
     if(d.sent_at)add("Sales","sent"+d.id,n+"Invoice sent","Sales",d.branch);
     if(d.viewed_at)add("Sales","seen"+d.id,n+"Customer viewed invoice","Sales",d.branch);
     if(d.state==="issued"&&d.due<day&&outstanding(d))add("Sales","late"+d.id+d.due,n+"Overdue since "+d.due,"Sales",d.branch);
   }
   if(d.kind==="quote"&&["accepted","declined","rejected"].includes(d.state))add("Sales",d.id+d.state,n+"Quotation "+d.state,"Sales",d.branch);
   if(d.kind==="expense")add("Expenses",d.id+d.state,n+"Expense "+d.state,"Expenses",d.branch);
   if(d.kind==="bill"&&d.state==="issued"&&outstanding(d)&&d.due<=day)add("Suppliers","bill"+d.id+d.due,n+"Supplier bill due","Purchases",d.branch);
 }
 for(const r of data.reminders)add("Sales",r.document+r.created_at,"Invoice reminder · "+r.outcome,"Sales",data.documents.find(d=>d.id===r.document)?.branch);
 for(const p of data.payments){
   const d=data.documents.find(x=>x.id===p.document);
   if(d)add("Payments",p.id+(p.reversed_at?"reversed":"paid"),d.number+(p.reversed_at?" · Payment reversed":d.kind==="invoice"?" · Payment received":" · Payment recorded"),d.kind==="invoice"?"Sales":d.kind==="payroll"?"Payroll":d.kind==="expense"?"Expenses":"Purchases",d.branch);
 }
 for(const i of data.items)if(!i.archived&&i.kind==="stock"&&i.quantity-i.reserved<=i.minimum)add("Stock",i.id+":"+i.stock_version,i.name+" · Low available stock","Inventory");
 for(const x of ops.cardExpenses)add("Cards",x.id,x.merchant+" · Card expense to review","Expenses");
 for(const c of ops.cycles){
   const plans=ops.plans.filter(p=>data.documents.some(d=>d.id===p.document&&d.payroll_cycle===c.id));
   const count=plans.filter(p=>p.state==="confirmed").length;
   const state=count?(count===plans.length?"completed":"partially completed"):c.state;
   add("Payroll",c.id+state+count,c.period+" · Payroll "+state,"Payroll");
 }
 for(const x of ops.plans)if(["pending","failed"].includes(x.state))add("Payments",x.id+x.state+ops.attempts.filter(a=>a.plan===x.id).length,x.method+" payment · "+x.state,"Reconciliation");
 for(const x of ops.people?.batches||[])if(x.state==="review"&&x.actor!==data.actor)add("Approvals",x.id,x.label+" · Approval required","Bulk payments");
 for(const x of ops.people?.transfers||[])if(["pending","failed"].includes(x.state))add("Payments",x.id+":"+x.revision,x.reference+" · "+x.state,"Bulk payments");
 return Array.from(rows.values());
}
const iso=(d:number)=>new Date(d).toISOString().slice(0,10),dayMs=86400000;
export const periods=["Last 7 days","Last 30 days","Month to date","Quarter to date","Year to date","Custom"];
export function range(period:string,end=today()){
 const month=Number(end.slice(5,7));
 const start=period===periods[0]||period===periods[1]?iso(Date.parse(end)-(period===periods[0]?6:29)*dayMs):
  end.slice(0,5)+String(period===periods[4]?1:period===periods[3]?Math.floor((month-1)/3)*3+1:month).padStart(2,"0")+"-01";
 return {start,end};
}
export function previous(start:string,end:string){
 const last=Date.parse(start)-dayMs;
 return {start:iso(last-(Date.parse(end)-Date.parse(start))),end:iso(last)};
}
export type Filter={start:string;end:string;currency:string;branch:string;department:string;contact:string;employee:string};
export function growth(current:number,prior:number){
 if(prior<=0)return "No positive baseline";
 const delta=BigInt(current)-BigInt(prior),base=BigInt(prior);
 const score=((delta<0n?-delta:delta)*10000n+base/2n)/base;
 return (delta<0n?"−":delta>0n?"+":"")+String(score/100n)+"."+String(score%100n).padStart(2,"0")+"%";
}
export const breakdowns=["Customer","Supplier","Employee","Branch","Department","Month","Product","Service","Expense category"];
export function insights(data:Desk,f:Filter){
 const inPeriod=(date:string)=>date.slice(0,10)>=f.start&&date.slice(0,10)<=f.end;
 const all=data.documents.flatMap(d=>{
   if(!f.department||!d.body.allocations?.length)return [d];
   const allocation=d.body.allocations.find(a=>a.name===f.department);
   if(!allocation)return [];
   return [{...d,total:allocation.amount,paid:portion(d.paid,allocation.amount,d.total),body:{...d.body,department:f.department,allocations:[allocation]}}];
 }).filter(d=>d.currency===f.currency&&(!f.branch||d.branch===f.branch)&&(!f.department||d.body.department===f.department)&&
  (!f.contact||d.contact===f.contact||d.body.vendor===f.contact)&&(!f.employee||d.body.salespersonId===f.employee||d.body.employee===f.employee));
 const ids=new Map(all.map(d=>[d.id,d]));
 const docs=all.filter(d=>inPeriod(d.kind==="expense"&&d.body.expenseDate||d.issued));
 const totals=report({...data,documents:docs},f.currency);
 const flows=data.payments.flatMap(p=>{
   const d=ids.get(p.document);if(!d)return [];
   const amount=d.kind==="invoice"?p.amount:f.department&&d.body.allocations?.length?
     -portion(p.amount,d.total,data.documents.find(x=>x.id===d.id)!.total):-p.amount;
   return [ ...(inPeriod(p.created_at)?[{d,amount,reference:p.reference,day:p.created_at,kind:"Payment"}]:[]),
    ...(p.reversed_at&&inPeriod(p.reversed_at)?[{d,amount:-amount,reference:p.reference,day:p.reversed_at,kind:"Reversal"}]:[]) ];
 });
 for(const r of data.refunds){
   const d=ids.get(r.document);
   if(d&&inPeriod(r.created_at))flows.push({d,amount:-r.amount,reference:r.reference,day:r.created_at,kind:"Refund"});
 }
 flows.sort((a,b)=>b.day.localeCompare(a.day));
 const cash=flows.reduce((n,x)=>integer(n+x.amount,Number.MAX_SAFE_INTEGER,Number.MIN_SAFE_INTEGER),0);
 const quotes=docs.filter(d=>d.kind==="quote"),invoices=docs.filter(d=>d.kind==="invoice"&&d.state==="issued");
 const converted=quotes.filter(q=>data.documents.some(d=>d.source===q.id&&d.kind==="invoice"&&d.state==="issued")).length;
 const aging=(kind:string)=>{
    const bins=[0,0,0,0,0];
    for(const d of docs.filter(x=>x.kind===kind&&x.state==="issued")){
      const days=(Date.parse(today())-Date.parse(d.due))/dayMs;
      const i=days<=0?0:days<=30?1:days<=60?2:days<=90?3:4;
      bins[i]=integer(bins[i]+outstanding(d),Number.MAX_SAFE_INTEGER);
    }
    return bins;
 };
 const breakdown=(by:string)=>{
   const values=new Map<string,{amount:number;docs:Doc[]}>();
   function add(key:string,amount:number,d:Doc){
     const group=values.get(key)||{amount:0,docs:[]};
     group.amount=integer(group.amount+amount,Number.MAX_SAFE_INTEGER);
     if(!group.docs.includes(d))group.docs.push(d);
     values.set(key,group);
   }
   for(const d of docs.filter(d=>d.state==="issued")){
     if(by==="Supplier"){if(d.kind==="bill")add(d.body.contact||"Other supplier",d.total,d);continue;}
     if(by==="Department"||by==="Expense category"){
       if(by==="Department"&&d.body.allocations?.length){
         for(const x of d.body.allocations)add(x.name,x.amount,d);
       }else if(d.kind==="expense")add((by==="Department"?d.body.department:d.body.category)||"Unassigned",d.total,d);
       continue;
     }
     if(d.kind!=="invoice"||!["delivered","partial"].includes(d.delivery))continue;
     const sales=recognised(data,d);
     if(by==="Product"||by==="Service"){
       d.body.lines.forEach((l,i)=>{
         const item=data.items.find(x=>x.id===l.item);
         if(sales.byLine[i]&&((item?.kind==="service")===(by==="Service")))add(l.name,sales.byLine[i],d);
       });
     }else add((by==="Customer"?d.body.contact:by==="Employee"?data.employees.find(e=>e.id===d.body.salespersonId)?.full_name||d.body.agent:
      by==="Month"?d.issued.slice(0,7):d.branch)||"Unassigned",sales.beforeTax,d);
   }
   return Array.from(values,([label,x])=>({label,...x})).sort((a,b)=>b.amount-a.amount);
 };
 const missing=invoices.filter(d=>["delivered","partial"].includes(d.delivery)&&
   !data.movements.some(x=>x.document===d.id&&x.cost<0)&&
   !data.documents.some(x=>x.state==="issued"&&["expense","bill"].includes(x.kind)&&
     ((d.source&&x.order_id===d.source)||(d.project&&x.project===d.project))&&x.currency===d.currency)).length;
 return {docs,flows,cash,totals,invoices,quotes,converted,aging,breakdown,missing};
}

// SpreadsheetML 2003. Explicit string cells keep references and user-entered
// names inert even when a value starts with =, +, - or @.
export function workbook(rows:(string|number)[][]){
 const escape=(s:string)=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
 const start='<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>'+
  '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'+
  '<Styles><Style ss:ID="Title"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#5144DA" ss:Pattern="Solid"/></Style></Styles>'+
  '<Worksheet ss:Name="Business report"><Table ss:DefaultColumnWidth="130">';
 return start+rows.map((r,i)=>"<Row>"+r.map(x=>"<Cell"+(i===0?' ss:StyleID="Title"':'')+'><Data ss:Type="'+
  (typeof x==="number"?"Number":"String")+'">'+escape(String(x))+"</Data></Cell>").join("")+"</Row>").join("")+"</Table></Worksheet></Workbook>";
}
