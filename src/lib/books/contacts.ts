import {outstanding,adjusted} from "./balances";
import {check,currencies,integer} from "./math";
import {today,type Doc,type Payment} from "./model";

export const contactFields=["person","email","phone","whatsapp","address","delivery","city","state","country",
  "category","tags","terms","notes","type","companyName","preferredCurrency"] as const;
export const customerColumns=["name",...contactFields];
export function contactInput(input:Record<string,unknown>){
  const field=(key:string,max=200)=>{
    const value=input[key]??"";
    check(typeof value==="string"&&value.length<=max&&!/[\x00-\x08\x0b-\x1f]/.test(value),"Check "+key+" and its length.");
    return value.trim();
  };
  const name=field("name",120);
  check(name,"Enter the contact name.");
  const details:Record<string,string>={};
  for(const key of contactFields)details[key]=field(key,key==="notes"?500:200);
  check(!details.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email),"Check the email address.");
  check(!details.preferredCurrency||currencies.includes(details.preferredCurrency),"Choose a supported currency.");
  check(!details.type||["Individual","Company"].includes(details.type),"Use Individual or Company.");
  return {name,details};
}
export function customerRows(table:string[][]){
  const [header,...rows]=table;
  const keys=header?.map(s=>s.trim());
  check(keys?.includes("name")&&keys.every(k=>customerColumns.includes(k))&&new Set(keys).size===keys.length,
    "Use the template headings, including name, without duplicates.");
  check(rows.length>0&&rows.length<=250,"Choose 1 to 250 customers per import.");
  const names=new Set<string>();
  return rows.map((row,index)=>{
    check(row.length===keys.length,"Check the columns in row "+(index+2)+".");
    const record=Object.fromEntries(keys.map((key,i)=>[key,row[i]]));
    const {name}=contactInput(record);
    check(!names.has(name.toLowerCase()),"Duplicate customer on row "+(index+2)+".");
    names.add(name.toLowerCase());
    return record;
  });
}

// Durations are calendar days to the final non-reversed payment, in UTC.
export function customerSummary(docs:Doc[],payments:Payment[],id:string,currency:string,aliases:string[]=[]){
  const parties=new Set([id,...aliases]);
  const invoices=docs.filter(d=>parties.has(d.contact)&&d.kind==="invoice"&&d.state==="issued"&&d.currency===currency);
  const ids=new Set(invoices.map(d=>d.id));
  const history=payments.filter(p=>ids.has(p.document)).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
  const dates=new Map<string,string>();
  for(const p of history)if(!p.reversed_at&&!dates.has(p.document))dates.set(p.document,p.created_at);
  const durations=invoices.filter(d=>d.total===d.paid&&dates.has(d.id)).map(d=>
    Math.max(0,(Date.parse(new Date(dates.get(d.id)!).toISOString().slice(0,10))-Date.parse(d.issued))/86400000));
  const sum=(f:(d:Doc)=>number)=>invoices.reduce((s,d)=>integer(s+f(d),Number.MAX_SAFE_INTEGER),0);
  return {history,lastPayment:history.find(p=>!p.reversed_at)?.created_at,
    projects:Array.from(new Set(docs.filter(d=>parties.has(d.contact)&&d.currency===currency&&d.project).map(d=>d.project))),
    credits:sum(d=>d.credited??0),invoiced:sum(d=>d.total),received:sum(d=>d.paid),outstanding:sum(d=>outstanding(d)),
    overdue:sum(d=>d.due<today()?outstanding(d):0),sales:sum(d=>d.delivery==="delivered"?adjusted(d).beforeTax:0),
    days:durations.length?Math.round(durations.reduce((s,x)=>s+x,0)/durations.length):null};
}
