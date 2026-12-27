import {check,integer} from "./math";

export const frequencies=["weekly","monthly","quarterly","yearly","custom"] as const;
export type Frequency=typeof frequencies[number];

export function nextCycle(current:string,anchor:string,frequency:Frequency,days:number|null,end:string|null){
  const date=new Date(current+"T00:00:00Z");
  check(Number.isFinite(date.valueOf())&&date.toISOString().slice(0,10)===current,"Invalid cycle date.");
  check(frequencies.includes(frequency),"Choose a repeat interval.");
  if(frequency==="weekly"||frequency==="custom"){
    date.setUTCDate(date.getUTCDate()+(frequency==="weekly"?7:integer(days,365,1)));
  }else{
    // Restore the original billing day after February and other shorter months.
    const month=date.getUTCMonth()+({monthly:1,quarterly:3,yearly:12})[frequency];
    const year=date.getUTCFullYear();
    const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    const day=integer(Number(anchor.slice(-2)),31,1);
    date.setTime(Date.UTC(year,month,Math.min(day,last)));
  }
  const result=date.toISOString().slice(0,10);
  return result>"2099-12-31"||(end&&result>end)?null:result;
}
