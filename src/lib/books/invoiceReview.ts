export function scheduledDate(due:string,offset:number){
 const time=Date.parse(due+"T00:00:00Z");
 return Number.isFinite(time)?new Date(time+offset*86400000).toISOString().slice(0,10):"";
}
export function lineAmount(quantity:number,price:number,discount:number){
 const gross=quantity*price;
 return Number.isSafeInteger(quantity)&&quantity>0&&price>=0&&discount>=0&&Number.isSafeInteger(gross)&&discount<=gross?gross-discount:null;
}
