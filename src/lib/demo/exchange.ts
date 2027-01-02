export type Currency="USD"|"EUR"|"GBP";
export type Rates=Record<Currency,number>&{spread:number};
export function exchange(minor:number,rates:Rates,currency:Currency,sell=false){
 const rate=rates[currency];
 if(!Number.isSafeInteger(minor)||minor<=0||!Number.isFinite(rate)||rate<=0||!Number.isFinite(rates.spread)||rates.spread<0||rates.spread>=1)return 0;
 const scale=1000000n,r=BigInt(Math.round(rate*1e6)),net=scale-BigInt(Math.round(rates.spread*1e6));
 if(!r)return 0;
 const value=Number(sell?BigInt(minor)*r*net/(scale*scale):BigInt(minor)*net/r);
 return Number.isSafeInteger(value)?value:0;
}

export const walletCodes=["GBP","USD","EUR","NGN"] as const;
export type WalletCode=typeof walletCodes[number];
export const isWallet=(value:unknown):value is WalletCode=>walletCodes.some(code=>code===value);
export const walletKey={GBP:"gbp",USD:"usd",EUR:"eur",NGN:"balance"} as const;
export function walletQuote(minor:number,rates:Rates,from:WalletCode,to:WalletCode){
  if(!isWallet(from)||!isWallet(to)||from===to||!Number.isSafeInteger(minor)||minor<=0)return 0;
  if(!Number.isFinite(rates.spread)||rates.spread<0||rates.spread>=1)return 0;
  const rate=(code:WalletCode)=>Math.round((code==="NGN"?1:rates[code])*1e6);
  const a=rate(from),b=rate(to);
  if(![a,b].every(n=>Number.isSafeInteger(n)&&n>0))return 0;
  const net=1000000n-BigInt(Math.round(rates.spread*1e6));
  const result=Number(BigInt(minor)*BigInt(a)*net/(BigInt(b)*1000000n));
  return Number.isSafeInteger(result)?result:0;
}
