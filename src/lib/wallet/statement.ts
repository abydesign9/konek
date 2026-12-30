import {decimalMinor} from "./amount";

export function statementRange(params:URLSearchParams) {
  const currency=params.get("currency") ?? "NGN";
  const from=params.get("from") || null, to=params.get("to") || null;
  const valid=(date:string|null)=>date===null || (
    /^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0,10)===date
  );
  if (["currency","from","to"].some(key=>params.getAll(key).length>1) ||
      !["NGN","USD","GBP","EUR"].includes(currency) ||
      !valid(from) || !valid(to) || (from && to && from>to)) return null;
  return {currency,from,to};
}

export type Posting={at:string; reference:string; kind:string; minor:string};
export function postedCsv(currency:string, opening:string, closing:string, entries:Posting[], generated:string) {
  let balance=BigInt(opening);
  const rows=[["UTC","Movement","Reference","Currency","Credit","Debit","Balance","Generated UTC"],
    ["","Opening","",currency,"","",decimalMinor(balance),generated]];
  for(const row of entries){
    const amount=BigInt(row.minor);
    balance+=amount;
    rows.push([row.at,row.kind,row.reference,currency,amount>0n?decimalMinor(amount):"",
      amount<0n?decimalMinor(-amount):"",decimalMinor(balance),generated]);
  }
  if (balance!==BigInt(closing)) return null;
  rows.push(["","Closing","",currency,"","",decimalMinor(balance),generated]);
  return rows.map(row=>row.join(",")).join("\r\n");
}
