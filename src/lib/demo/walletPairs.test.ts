import {expect,it} from "vitest";
import {walletCodes,walletQuote,walletKey} from "./exchange";
import {apply} from "./service";
import type {Snapshot} from "./catalog";
const rates={USD:1500,GBP:1900,EUR:1600,spread:0.01};
for(const source of walletCodes)for(const destination of walletCodes){
 if(source===destination)continue;
 it(source+" to "+destination+" debits once and credits only a conversion",()=>{
   const state={balance:200000,usd:300000,gbp:400000,eur:500000} as Snapshot;
   const amount=10000,quoted=walletQuote(amount,rates,source,destination);
   const data={amount,source,destination,quoted,rates,option:0,revision:0};
   const debit={...state,[walletKey[source]]:state[walletKey[source]]!-amount};
   expect(apply(state,{...data,action:"abroad"},0).next).toEqual(debit);
   expect(apply(state,{...data,action:"convert"},0).next).toEqual({...debit,[walletKey[destination]]:state[walletKey[destination]]!+quoted});
   expect(()=>apply(state,{...data,action:"convert",quoted:quoted+1},0)).toThrow();
 });
}
