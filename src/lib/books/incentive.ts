import {check,integer,minor,portion} from "./math";
import type {Doc,Desk} from "./model";

export const bases=["revenue","profit","fixed","tiered","target"];
export const events=["collection","invoice","full"];
export type Rule={basis:string;event:string;rate:number;target:number;upper:number;cost:number;fixed:number;
 item:string;customer:string;tax:boolean;delivery:boolean;discount:boolean;deposit:boolean;due:string;
 team:{employee:string;share:number}[]};
export type Award={id:string;actor:string;invoice:string;rule:Rule;approved:number|null;reviewer:string|null;version:number};
export type Transfer={id:string;payee:string;batch:string;reference:string;category:string;amount:number;fee:number;method:string;state:string;revision:number};
export type People={awards:Award[];batches:{id:string;branch?:string;department?:string;label:string;currency:string;actor:string;state:string}[];
 transfers:Transfer[];controls:{rules?:import("./routing").Route[];currency:string;threshold:number;version:number;reason:string}[];
 reviews:{profile_version?:number;expired?:boolean;subject:string;actor:string;role:string;version:number;kind:string;value:number;note:string;created_at:string}[];
 events:{transfer:string;revision:number;outcome:string;reason:string;created_at:string}[]};

export function calculate(d:Doc,r:Rule){
 const l=d.body.lines.filter(x=>!r.item||r.item===x.item);
 check(l.length&&(!r.customer||r.customer===d.contact),"The invoice does not match this rule.");
 const sum=l.reduce((n,x)=>n+x.quantity*x.price-x.discount,0);
 const part=(n:number)=>r.item?portion(n,sum,d.body.subtotal):n;
 const sale=r.discount?part(d.body.net):l.reduce((n,x)=>n+x.quantity*x.price,0);
 const base=integer(sale+(r.tax?part(d.body.tax):0)+(r.delivery?part(d.body.delivery):0));
 const active=d.state==="issued"&&(!d.disputed), balance=active?d.total-(d.credited||0):0;
 const net=balance?portion(base,balance,d.total):0;
 const eligible=Math.max(0,net-(r.basis==="profit"?r.cost:0));
 const potential=!eligible?0:r.basis==="fixed"?r.fixed:r.basis==="target"&&eligible<r.target?0:
   r.basis==="tiered"?integer(portion(Math.min(eligible,r.target),r.rate)+portion(Math.max(0,eligible-r.target),r.upper)):portion(eligible,r.rate);
 const collected=Math.min(balance,d.paid);
 const earned=r.event==="invoice"||collected===balance?potential:r.event==="full"?0:
   portion(potential,Math.max(0,collected-(r.deposit?0:d.body.deposit)),balance);
 return {eligible,potential,earned,remaining:potential-earned};
}
// Cumulative boundaries keep every split exact, including a single odd kobo.
export function shareOf(rule:Rule,amount:number,employee:string){
 let start=0;
 for(const x of rule.team){
   if(x.employee===employee)return portion(amount,start+x.share)-portion(amount,start);
   start+=x.share;
 }
 return 0;
}
export function statement(data:Desk,a:Award,employee:string){
 const d=data.documents.find(x=>x.id===a.invoice)!;
 const s=calculate(d,a.rule),earned=shareOf(a.rule,s.earned,employee);
 let paid=0,reserved=0;
 for(const x of data.documents){
   if(x.kind!=="payroll"||x.body.employee!==employee||x.state==="rejected")continue;
   const n=x.body.awards?.find(z=>z.id===a.id)?.amount||0;
   if(x.paid===x.total||data.operations?.plans.some(p=>p.document===x.id&&p.state==="confirmed"))paid+=n;else reserved+=n;
 }
 const due=earned-paid-reserved;
 const state=!s.eligible?"Reversed":a.approved!==null&&a.approved!==s.earned?"Adjusted":paid&&paid===earned?"Paid":
   reserved?"In payroll":a.approved!==null?"Approved":!earned?"Estimated":"Pending approval";
 return {...s,earnedTotal:s.earned,earned,paid,reserved,due,state,invoice:d};
}
export const categories=["Payroll","Supplier","Contractor","Reimbursement","Commission","Other"];
export const header="beneficiary,reference,category,amount,method";
export function parseBatch(input:string){
 const lines=input.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
 check(lines.shift()===header&&lines.length>0&&lines.length<=200,"Use the template with 1–200 payments.");
 const refs=new Set(),duplicates=new Set();
 return lines.map((line,i)=>{
   const [label,reference,category,raw,method,...rest]=line.split(",").map(x=>x.trim());
   const amount=minor(raw||""),key=[label,category,amount].join("|");
   check(!rest.length&&/^TEST-[A-Z0-9-]{2,50}$/.test(label)&&/^[A-Z0-9][A-Z0-9_-]{2,49}$/.test(reference)&&
     categories.includes(category)&&amount>0&&amount<=9e12&&["card","wallet","transfer"].includes(method),"Check payment row "+(i+1)+".");
   check(!refs.has(reference)&&!duplicates.has(key),"Duplicate payment on row "+(i+1)+".");
   refs.add(reference);duplicates.add(key);
   return {label,reference,category,amount,method,fee:method==="wallet"?0:method==="transfer"?2500:portion(amount,100)};
 });
}
export function batchTotals(rows:{amount:number;fee:number;state?:string}[]){
 const sum=rows.reduce((n,x)=>integer(n+x.amount),0),fees=rows.reduce((n,x)=>integer(n+x.fee),0);
 const count=(state:string)=>rows.filter(x=>x.state===state).length;
 const confirmed=count("confirmed"),pending=count("pending"),failed=count("failed");
 return {sum,fees,debit:integer(sum+fees),confirmed,pending,failed,status:confirmed===rows.length?"Complete":confirmed?"Partial":pending?"Reconciling":failed?"Failed":"Ready"};
}
