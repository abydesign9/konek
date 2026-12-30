import type {Contact,Doc,Item} from "./model";
import {outstanding} from "./balances";
import {integer} from "./math";

export function openByContact(contacts:Pick<Contact,"id"|"merged_into">[],documents:Pick<Doc,"kind"|"contact"|"currency"|"due"|"state"|"paid"|"credited"|"total"|"disputed">[],today:string){
  const owners=new Map(contacts.map(c=>[c.id,c.merged_into||c.id]));
  const result=new Map<string,Map<string,{amount:number;late:number;disputed:boolean}>>();
  for(const d of documents){
    if(d.state!=="issued"||d.kind!=="invoice")continue;
    const amount=outstanding(d),id=owners.get(d.contact);
    if(!amount||!id)continue;
    const group=result.get(id)??new Map<string,{amount:number;late:number;disputed:boolean}>();
    const item=group.get(d.currency)??{amount:0,late:0,disputed:false};
    item.amount=integer(item.amount+amount,Number.MAX_SAFE_INTEGER);
    if(d.due&&d.due<today)item.late+=amount;
    item.disputed ||= d.disputed;
    group.set(d.currency,item);
    result.set(id,group);
  }
  return result;
}
export function needsStock(item:Pick<Item,"quantity"|"reserved"|"minimum"|"archived"|"kind">){
  return item.kind==="stock"&&!item.archived&&item.quantity-item.reserved<=item.minimum;
}
