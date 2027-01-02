import type {Action} from "./catalog";
import {isWallet,type Rates,type WalletCode} from "./exchange";

export const payable:Action[]=["airtime","data","electricity","cable","betting","exam","gift","router",
 "international","roaming","tuition","fees","call","market","esim","renew","schedule","run","spend","squad","send","withdraw"];
export const invoiceCurrencyAllowed=(a:Action)=>["international","roaming","tuition","fees","market","gift","call"].includes(a);

export type Payment={payFrom:WalletCode;billCurrency:WalletCode;debit:number};
// Exact-output inverse of walletQuote. Round up only once, to the smallest
// debit that covers the bill in full. Same-currency payments have no spread.
export function paymentQuote(amount:number,from:WalletCode,to:WalletCode,rates:Rates){
 if(!isWallet(from)||!isWallet(to)||!Number.isSafeInteger(amount)||amount<=0)return;
 if(from===to)return {debit:amount,rate:1,spread:0};
 const unit=(c:WalletCode)=>Math.round((c==="NGN"?1:rates[c])*1e6);
 const a=unit(from),b=unit(to),net=1000000-Math.round(rates.spread*1e6);
 if(![a,b,net].every(x=>Number.isSafeInteger(x)&&x>0)||net>1000000||rates.spread<0)return;
 const numerator=BigInt(amount)*BigInt(b)*1000000n,denominator=BigInt(a)*BigInt(net);
 const debit=Number((numerator+denominator-1n)/denominator);
 if(Number.isSafeInteger(debit))return {debit,rate:a/b*net/1e6,spread:rates.spread};
}
