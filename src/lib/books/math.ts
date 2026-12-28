export class BookError extends Error {
  constructor(message:string,readonly status=400){super(message);}
}
export function check(test:unknown,message="Check the details and try again.",status=400):asserts test{
  if(!test)throw new BookError(message,status);
}
export const currencies=["NGN","USD","EUR","GBP"];
export function integer(n:unknown,max=9_000_000_000_000,min=0):number{
  check(typeof n==="number"&&Number.isSafeInteger(n)&&n>=min&&n<=max,"Enter a valid amount or quantity.");
  return n;
}
export function portion(n:number,part:number,whole=10000){
  integer(n);integer(part);integer(whole,9e12,1);
  return integer(Number((BigInt(n)*BigInt(part)+BigInt(whole)/2n)/BigInt(whole)));
}
export function minor(input:string){
  const s=input.trim()||"0";
  if(!/^\d{1,11}(\.\d{1,2})?$/.test(s))return -1;
  const [a,b=""]=s.split(".");
  return Number(a+b.padEnd(2,"0"));
}
export const money=(amount:number,currency:string)=>new Intl.NumberFormat("en-NG",{style:"currency",currency,minimumFractionDigits:2}).format(amount/100);
export type Line={description?:string;item:string;name:string;unit:string;quantity:number;price:number;discount:number};
export function totals(lines:Line[],discount:number,taxRate:number,delivery:number,extra:number,depositRate:number,depositFixed:number){
  check(lines.length>0&&lines.length<=50,"Choose between one and fifty items.");
  const subtotal=lines.reduce((sum,l)=>{
    const gross=integer(integer(l.quantity,1000000,1)*integer(l.price));
    return integer(sum+gross-integer(l.discount,gross));
  },0);
  const net=subtotal-integer(discount,subtotal);
  const tax=portion(net,integer(taxRate,10000));
  const total=integer(net+tax+integer(delivery)+integer(extra),9e12,1);
  check(!depositFixed||!depositRate,"Choose either a fixed deposit or a percentage.");
  const deposit=integer(depositFixed,total)||portion(total,integer(depositRate,10000));
  return {subtotal,net,tax,total,deposit};
}
export function commission(net:number,rate:number,paid:number,total:number,stageCommission?:number){
  const potential=stageCommission===undefined?portion(net,integer(rate,10000)):integer(stageCommission);
  const earned=portion(potential,integer(paid,total),total);
  return {potential,earned,remaining:potential-earned};
}
export function salary(base:number,allowances:number,bonus:number,commission:number,deductions:number){
  const gross=integer(integer(base)+integer(allowances)+integer(bonus)+integer(commission));
  return {gross,net:integer(gross-integer(deductions,gross),9e12,1)};
}
