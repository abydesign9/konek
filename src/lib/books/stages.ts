import type {Body} from "./model";
import {check,integer,portion} from "./math";

// Split the agreed components cumulatively so every rounding remainder goes
// to exactly one stage. Never recalculate tax on a newly rounded stage.
export function serviceStages(body:Body,total:number,number:string){
  const {deposit,net,tax,delivery,extra,discount,subtotal}=body;
  check(deposit>0&&deposit<total,"A two-stage invoice requires a partial deposit.");
  check(net+tax+delivery+extra===total&&subtotal===net+discount,"Review the quotation totals.");
  const first=(amount:number)=>portion(amount,deposit,total);
  const firstNet=first(net),firstDiscount=first(discount);
  const firstSubtotal=firstNet+firstDiscount;
  const firstTax=first(net+tax)-firstNet;
  const firstDelivery=first(net+tax+delivery)-firstNet-firstTax;
  const firstExtra=deposit-firstNet-firstTax-firstDelivery;
  const potential=portion(net,body.commission);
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
