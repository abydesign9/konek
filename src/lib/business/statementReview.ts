type Statement={opening:string;closing:string;entries:{amount:string;balance:string}[]};
export function reviewStatement(statement:Statement){
  let running=BigInt(statement.opening),credits=0n,debits=0n;
  let valid=true;
  for(const row of statement.entries){
    const amount=BigInt(row.amount);
    running+=amount;
    if(amount>0n)credits+=amount;
    else debits-=amount;
    if(running!==BigInt(row.balance))valid=false;
  }
  return {credits:String(credits),debits:String(debits),net:String(credits-debits),valid:valid&&running===BigInt(statement.closing)};
}
export function dateWindow(today:string,period:string){
  const [year,month]=today.split("-").map(Number);
  const day=(timestamp:number)=>new Date(timestamp).toISOString().slice(0,10);
  if(period==="Last month")return {from:day(Date.UTC(year,month-2,1)),to:day(Date.UTC(year,month-1,0))};
  if(period==="This month")return {from:today.slice(0,8)+"01",to:today};
  return {from:day(Date.parse(today)-(period==="Last 7 days"?6:29)*86400000),to:today};
}
