import {commission,integer,portion} from "./math";
import type {Doc} from "./model";

export function outstanding(d:Pick<Doc,"total"|"paid"|"credited">){
  return integer(d.total-d.paid-(d.credited??0));
}

// Allocate a general price concession pro rata across the original components.
// Recalculate from cumulative credits to avoid drift from repeated rounding.
export function adjusted(d:Doc){
  const {body:b,total,paid}=d;
  const remaining=total-(d.credited??0);
  const scale=(amount:number)=>portion(amount,remaining,total);
  const net=scale(b.net);
  const beforeTax=scale(b.net+b.delivery+b.extra);
  const potential=scale(b.stageCommission??portion(b.net,b.commission));
  const incentive=remaining?commission(net,b.commission,paid,remaining,potential):{earned:0,remaining:0,potential:0};
  return {beforeTax,net,tax:remaining-beforeTax,incentive};
}
