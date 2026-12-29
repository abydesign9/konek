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
