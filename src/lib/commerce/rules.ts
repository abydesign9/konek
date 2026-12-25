export class CommerceError extends Error {}
export function ensure(v:unknown,msg="Check your workspace, role and approval"):asserts v{
 if(!v)throw new CommerceError(msg);
}
export const positive=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0&&n<=1000000000;
export const label=(s:unknown):s is string=>typeof s==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,63}$/.test(s);
export type Line={name:string;quantity:number;unit:number};
export function price(lines:Line[],discount:number,tax:number){
 ensure(Array.isArray(lines)&&lines.length>0&&lines.length<=50&&[discount,tax].every(n=>n===0||positive(n)),"Check items, tax and discount");
 let subtotal=0;
 for(const l of lines){
  ensure(l&&label(l.name)&&positive(l.quantity)&&l.quantity<=1000&&positive(l.unit),"Check quantity and price");
  subtotal+=l.quantity*l.unit;
 }
 const total=subtotal-discount+tax;
 ensure(discount<=subtotal&&positive(total),"Check invoice total");
 return total;
}
export const header="row_id,beneficiary_id,currency,amount,reference";
export function parsePayroll(csv:string,accounts:string[],fee=5000){
 ensure(typeof csv==="string"&&csv.length<=100000,"Choose a smaller CSV");
 const [head,...lines]=csv.trim().split(/\r?\n/);
 ensure(head===header&&lines.length&&lines.length<=200,"Use the template with 1–200 rows");
 const ids=new Set(),refs=new Set();
 const rows=lines.map((line,i)=>{
  const [id,recipient,currency,amount,reference,...more]=line.split(",");
  const minor=Math.round(Number(amount)*100);
  const error=more.length||!label(id)||!label(reference)?"Invalid columns or reference":
   ids.has(id)||refs.has(reference)?"Duplicate row or reference":currency!=="NGN"?"NGN only":
   !accounts.includes(recipient)?"Unknown beneficiary":!/^\d{1,8}(\.\d{1,2})?$/.test(amount)||!positive(minor)?"Invalid amount":"";
  ids.add(id);refs.add(reference);
  return {line:i+2,id,recipient,reference,minor,fee,error};
 });
 return {rows,total:rows.reduce((n,r)=>n+(r.error?0:r.minor+r.fee),0),errors:rows.filter(r=>r.error)};
}
