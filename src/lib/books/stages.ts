import type {Body} from "./model";
import {check,integer,portion} from "./math";

// Split the agreed components cumulatively so every rounding remainder goes
// to exactly one stage. Never recalculate tax on a newly rounded stage.
function split(body:Body,total:number,number:string,potential:number){
  const {deposit,net,tax,delivery,extra,discount,subtotal}=body;
  check(deposit>0&&deposit<total,"A two-stage invoice requires a partial deposit.");
  check(net+tax+delivery+extra===total&&subtotal===net+discount,"Review the quotation totals.");
  const first=(amount:number)=>portion(amount,deposit,total);
  const firstNet=first(net),firstDiscount=first(discount);
  const firstSubtotal=firstNet+firstDiscount;
  const firstTax=first(net+tax)-firstNet;
  const firstDelivery=first(net+tax+delivery)-firstNet-firstTax;
  const firstExtra=deposit-firstNet-firstTax-firstDelivery;
  const firstCommission=net?portion(potential,firstNet,net):0;
  function stage(initial:boolean){
    const share=(full:number,part:number)=>integer(initial?part:full-part);
    let running=0,prior=0;
    const lines=body.lines.map(line=>{
      const agreed=integer(line.quantity*line.price-line.discount);
      running=integer(running+agreed);
      const cumulative=subtotal?portion(running,firstSubtotal,subtotal):0;
      const price=share(agreed,cumulative-prior);
      prior=cumulative;
      return {...line,unit:"stage",quantity:1,price,discount:0};
    });
    check(running===subtotal,"Check the original line amounts.");
    const amount=share(total,deposit);
    const snapshot:Body={...body,lines,stage:initial?"deposit":"balance",quotation:number,
      net:share(net,firstNet),subtotal:share(subtotal,firstSubtotal),discount:share(discount,firstDiscount),
      tax:share(tax,firstTax),delivery:share(delivery,firstDelivery),extra:share(extra,firstExtra),
      stageCommission:share(potential,firstCommission),deposit:0,total:amount};
    check(snapshot.net+snapshot.tax+snapshot.delivery+snapshot.extra===amount);
    return snapshot;
  }
  return [stage(true),stage(false)] as const;
}

export function serviceStages(body:Body,total:number,number:string){
  return split(body,total,number,portion(body.net,body.commission));
}

export type Milestone={label:string;amount:number;due:string};
export const maximumMilestones=12;

export function validatePlan(plan:Milestone[],total:number,deposit:number,today:string){
  check(plan.length>=2&&plan.length<=maximumMilestones,"Choose between 2 and 12 milestones.");
  const labels=new Set<string>();
  let remaining=integer(total),previous="";
  for(const row of plan){
    const label=row.label.trim().replace(/\s+/g," ").toLowerCase();
    check(label.length>0&&row.label.length<=64&&!/[\x00-\x1f]/.test(row.label)&&!labels.has(label),
      "Give each milestone a different name of up to 64 characters.");
    labels.add(label);
    check(/^20\d\d-\d\d-\d\d$/.test(row.due)&&Number.isFinite(Date.parse(row.due))&&
      new Date(row.due).toISOString().startsWith(row.due)&&row.due>=today&&row.due>previous,
      "Start today or later and choose a later due date for each milestone.");
    previous=row.due;
    check(Number.isSafeInteger(row.amount)&&row.amount>0&&row.amount<=remaining,
      "Each milestone needs a positive amount within the quotation total.");
    remaining-=row.amount;
  }
  check(!remaining,"The milestone amounts must add up to the quotation total.");
  check(!deposit||plan[0].amount===deposit,"Keep the agreed deposit as the first milestone.");
}

// Allocate from the unbilled remainder each time. This keeps every component
// non-negative, even when the next invoice is only one minor unit.
export function milestoneInvoices(body:Body,total:number,number:string,plan:Milestone[],today:string){
  validatePlan(plan,total,body.deposit,today);
  let rest=body,remaining=total,commission=portion(body.net,body.commission);
  return plan.map(({amount,label,due},index)=>{
    let current=rest;
    if(index<plan.length-1){
      const [first,last]=split({...rest,deposit:amount},remaining,number,commission);
      current=first;
      rest=last;
      remaining-=amount;
      commission=last.stageCommission!;
    }
    const snapshot:Body={...current,stage:"milestone",milestone:{position:index+1,count:plan.length,label:label.trim()}};
    return {snapshot,amount,due};
  });
}
