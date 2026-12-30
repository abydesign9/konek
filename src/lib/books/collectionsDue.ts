import {outstanding} from "./balances";
import type {Doc} from "./model";
import {integer} from "./math";

type Invoice=Pick<Doc,"id"|"number"|"state"|"kind"|"paid"|"total"|"credited"|"currency"|"due"|"disputed"> & {body:Pick<Doc["body"],"contact">};

const periods=["Overdue","Due today","Next 7 days"] as const;
export function duePeriod(due:string,asOf:string){
  if(!due)return null;
  if(due<asOf)return periods[0];
  if(due===asOf)return periods[1];
  return Date.parse(due)-Date.parse(asOf)<=7*86400000?periods[2]:null;
}

export function linkedInvoice(documents:Pick<Doc,"id"|"kind"|"currency"|"branch">[],params:URLSearchParams){
  const id=params.get("invoice"),branch=params.get("branch"),currency=params.get("currency");
  return documents.find(x=>x.id===id&&x.kind==="invoice"&&x.currency===currency&&(!branch||x.branch===branch))?.id;
}

export function collectionsDue(records:Invoice[],currency:string,asOf:string){
  const buckets=periods.map(label=>({
    label,amount:0,count:0,rows:[] as {id:string;number:string;customer:string;due:string;amount:number;disputed:boolean}[]
  }));

  const due=records.filter(d=>d.kind==="invoice"&&d.state==="issued"&&d.currency===currency&&duePeriod(d.due,asOf))
    .sort((a,b)=>a.due.localeCompare(b.due)||a.number.localeCompare(b.number));
  for(const d of due){
    const amount=outstanding(d);
    if(!amount)continue;
    const group=buckets.find(g=>g.label===duePeriod(d.due,asOf))!;
    group.amount=integer(group.amount+amount,Number.MAX_SAFE_INTEGER);
    group.count++;
    if(group.rows.length<5)group.rows.push({id:d.id,number:d.number,customer:d.body.contact,due:d.due,amount,disputed:d.disputed});
  }
  return buckets;
}
