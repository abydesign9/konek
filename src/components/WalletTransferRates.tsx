"use client";

import {useEffect,useState} from "react";
import {displayRates,type DisplayRates} from "@/lib/money/displayRates";

const codes=["GBP","USD","EUR"] as const;
const symbol={GBP:"£",USD:"$",EUR:"€"};
const format=(minor:number)=>(minor/100).toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2});
export function WalletTransferRates(){
  const [rates,setRates]=useState<DisplayRates|null>(null);
  const [loading,setLoading]=useState(true);
  const [code,choose]=useState<typeof codes[number]>("GBP");
  const [side,select]=useState<"send"|"receive">("send");
  const [raw,set]=useState("100");
  useEffect(()=>{
    const controller=new AbortController();
    let busy=false;
    async function refresh(){
      if(document.hidden||busy)return;
      busy=true;
      try{
        const response=await fetch("/api/public/transfer-rates",{cache:"no-store",signal:controller.signal});
        setRates(response.ok?displayRates((await response.json()).rates):null);
      }catch{if(!controller.signal.aborted)setRates(null)}
      finally{busy=false;if(!controller.signal.aborted)setLoading(false)}
    }
    void refresh();
    const timer=setInterval(refresh,60000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
  },[]);
  const [rate,fee]=rates?.[code]??[0,0];
  const factor=Math.round(rate*100);
  const units=/^\d{1,9}(?:\.\d{0,2})?$/.test(raw)?Math.round(Number(raw)*100):0;
  const send=side==="send"?units:factor?Math.ceil(units*100/factor):0;
  const receive=Math.round(send*factor/100);
  const valid=!!rate && send>=100 && send<=100000 && (side==="send"||units>=factor);
  const sym=symbol[code];
  return <section className="rv-panel personal-quote">
    <h2>Transfer calculator</h2>
    <div className="personal-tabs" role="group" aria-label="Sending currency">
      {codes.map(c=><button type="button" key={c} aria-pressed={c===code} onClick={()=>choose(c)}>{c}</button>)}
    </div>
    {!rates?<p role="status">{loading?"Loading rates…":"Rates are unavailable right now."}</p>:<>
      {(["send","receive"] as const).map(key=><label key={key}>
        {key==="send"?"You send":"Recipient gets"}
        <span><input aria-label={key==="send"?"Amount in "+code:"Amount in naira"} inputMode="decimal"
          onFocus={e=>e.target.select()} value={side===key?raw:valid?format(key==="send"?send:receive):""}
          onChange={e=>{select(key);set(e.target.value)}}/>
          {key==="send"?code:"NGN"}</span>
      </label>)}
      <p>1 {code} = ₦{format(factor)} · Fee {sym}{format(fee)}</p>
      <output>{valid?"Total "+sym+format(send+fee)+(side==="receive"&&receive!==units?" · Rounded to ₦"+format(receive):""):"Enter "+sym+"1 to "+sym+"1,000 or the equivalent in naira."}</output>
    </>}
  </section>;
}
