import {it,expect} from "vitest";
import {paymentQuote,payable} from "./servicePayment";
import {walletCodes,walletKey,walletQuote} from "./exchange";
import {apply} from "./service";
import {price,type Snapshot} from "./catalog";
const rates={USD:1500,GBP:1900,EUR:1650,spread:0.015};
for(const from of walletCodes){
 for(const to of walletCodes)it(from+" pays "+to+" bills with one rounding step",()=>{
  for(const n of [1,17,10000,9999999]){
   const q=paymentQuote(n,from,to,rates)!;
   if(from===to)expect(q.debit).toBe(n);
   else{
    expect(walletQuote(q.debit,rates,from,to)).toBeGreaterThanOrEqual(n);
    expect(walletQuote(q.debit-1,rates,from,to)).toBeLessThan(n);
   }
  }
 });
 for(const action of payable)it(action+" debits only "+from,()=>{
  const s={balance:10000000,usd:10000000,eur:10000000,gbp:10000000,esim:action==="renew"?"installed":"none",expires:0,card:"active",limit:5000000,spent:0,schedule:action==="run"?30000:0,scheduleWallet:from} as Snapshot;
  const amount=price(action,s)??30000;
  const payment={payFrom:from,billCurrency:"NGN" as const,debit:paymentQuote(amount,from,"NGN",rates)!.debit};
  const cmd={action,amount,payment,rates,revision:0,option:0};
  const {next}=apply(s,cmd,1);
  for(const c of walletCodes)expect(next[walletKey[c]]).toBe(10000000-(c===from&&action!=="schedule"?payment.debit:0));
  expect(()=>apply(s,{...cmd,payment:{...payment,debit:payment.debit+1}},1)).toThrow();
  if(action!=="schedule")expect(()=>apply({...s,[walletKey[from]]:0},cmd,1)).toThrow();
 });
}
