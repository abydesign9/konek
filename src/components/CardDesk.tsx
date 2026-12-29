"use client";
import {scheduleRead} from "@/lib/scheduleRead";
import {FeaturePreview} from "@/components/ComingSoon";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {businessFetch} from "@/lib/business/scopedFetch";
import {parseNaira} from "@/lib/wallet/parseNaira";
import type {Fees} from "@/lib/cards/programme";
import {CardFace,FeesView,LoadView,ServiceNote,cash,type Face} from "./CardViews";

type Product={id:string;name:string;form:string;currency:string;fees:Fees;price:string;linked:boolean};
type Card=Face&{id:string;generation?:number;mine:boolean;enabled:boolean;fees:Fees;shipping:string;categories:string[];per_purchase:string;monthly:string;
 pending:{id:string;action:string;state:string;review?:boolean}[];history:{created_at:string;action:string;amount:number}[];
 purchases:{id:string;category:string;captured:number;refunded:number;due:number;disputed:boolean;generation?:number;claim?:string}[]};
type Data={costCentres?:{id:string;name:string}[];products:Product[];manager:boolean;people:{id:string;full_name:string}[];cards:Card[]};
const field="mt-1 min-h-12 w-full min-w-0 rounded-xl border border-indigo/15 bg-white px-3 py-3 text-indigo";
const button="min-h-12 w-full rounded-xl bg-indigo px-4 py-3 font-semibold text-white disabled:opacity-50";
const green="min-h-12 w-full rounded-xl bg-[#067456] px-4 py-3 font-semibold text-white disabled:opacity-50";
const categories=["online","travel","supplies","subscriptions"];
export function CardDesk({company=false,initialProduct=""}:{company?:boolean;initialProduct?:string}){
 const [data,setData]=useState<Data>(),[selected,pick]=useState(""),[product,choose]=useState(initialProduct);
 const [exceptionReason,setExceptionReason]=useState(""),[costCentre,setCostCentre]=useState("");
 const [holder,assign]=useState(""),[label,setLabel]=useState(""),[mode,setMode]=useState(initialProduct?"issue":""),[pin,setPin]=useState("");
 const [single,setSingle]=useState("100"),[monthly,setMonthly]=useState("500"),[allowed,setAllowed]=useState(categories);
 const [value,setValue]=useState("50"),[address,confirm]=useState(false),[busy,setBusy]=useState(false),[notice,say]=useState("");
 const [purchase,setPurchase]=useState(""),[reason,setReason]=useState("unrecognized");
 const lock=useRef(false);
 const send=useCallback((init?:RequestInit)=>company?businessFetch("/api/business/cards/service",init):fetch("/api/cards/service",{...init,cache:"no-store"}),[company]);
 const refresh=useCallback(async()=>{
  const response=await send();const d=await response.json();
  if(!response.ok){setData(undefined);throw Error(d.error||"Sign in to your workspace.");}
  setData(d);
 },[send]);
 useEffect(()=>scheduleRead(()=>{refresh().catch(()=>say("Could not retrieve cards. Refresh or contact support."));}), [refresh]);
 useEffect(()=>{
  if(!company)return;
  const reset=()=>{setPin("");setMode("");confirm(false);setPurchase("");say("");};
  window.addEventListener("konek:workspace-picker",reset);
  return ()=>window.removeEventListener("konek:workspace-picker",reset);
 },[company]);
 const card=data?.cards.find(c=>c.id===selected)??data?.cards[0];
 const item=data?.products.find(p=>p.id===product)??(!product?data?.products[0]:undefined);
 function show(action:string){
  setMode(action);say("");setPin("");confirm(false);
  setSingle(action==="controls"&&card?String(Number(card.per_purchase)/100):"100");
  setMonthly(action==="controls"&&card?String(Number(card.monthly)/100):"500");
  setAllowed(action==="controls"&&card?card.categories:categories);
 }
 async function act(action:string,extra:Record<string,unknown>={}){
  if(lock.current)return;
  lock.current=true;setBusy(true);say("");
  try{
   const body={action,id:action==="issue"?undefined:card?.id,...extra};
   const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(body)));
   const slot="card:"+Array.from(new Uint8Array(bytes)).join("-");
   const key=sessionStorage.getItem(slot)||crypto.randomUUID();
   sessionStorage.setItem(slot,key);
   const r=await send({method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key},
    body:JSON.stringify({...body,pin:["freeze","lost","dispute","check"].includes(action)?undefined:pin}),signal:AbortSignal.timeout(20000)});
   const result=await r.json();
   if(r.status<500)sessionStorage.removeItem(slot);
   if(!r.ok){say(result.error||"Check the original instruction.");await refresh();return;}
   if(result.cardId)pick(result.cardId);
   show("");await refresh();
   say(result.message??(result.state==="pending"?"Request recorded. Check issuer status below.":action==="dispute"?"Dispute recorded. Keep the purchase reference.":"Card activity updated."));
  }catch{say("Result unconfirmed. Refresh before trying again. Contact support if your card is missing.");}
  finally{lock.current=false;setBusy(false);setPin("");}
 }
 const controls=<>
  <label>Per purchase<input inputMode="decimal" className={field} value={single} onChange={e=>setSingle(e.target.value)}/></label>
  <label>Monthly limit<input inputMode="decimal" className={field} value={monthly} onChange={e=>setMonthly(e.target.value)}/></label>
  <div>Allowed categories</div><div className="grid grid-cols-2">{categories.map(k=><label key={k} className="py-3 capitalize"><input type="checkbox" checked={allowed.includes(k)} onChange={e=>setAllowed(e.target.checked?[...allowed,k]:allowed.filter(x=>x!==k))}/> {k}</label>)}</div>
 </>;
 const addressField=<label className="py-3"><input checked={address} onChange={e=>confirm(e.target.checked)} type="checkbox"/> Confirm delivery to 1 Test Lane, Lagos · synthetic address only</label>;
 const limits={single:parseNaira(single),monthly:parseNaira(monthly),categories:allowed};
 const pinField=<label>Fresh Raviion payment PIN<input className={field} type="password" autoComplete="off" inputMode="numeric" maxLength={4} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,""))}/></label>;
 const amount=parseNaira(value)??0,f=card?.fees;
 const fee=f?Math.min(f.cap??Number.MAX_SAFE_INTEGER,Math.max(f.floor,Math.ceil(amount*f.fundRate/100000))):0;
 const closed=card&&["terminated","rejected"].includes(card.state);
 const active=card?.state==="active"&&!card.blocked;
 return <section data-preview={!!(data&&!card&&!data.products.length&&!company)} className="mx-auto mb-5 flex w-full max-w-lg flex-col gap-3 text-sm text-indigo">
  {data&&!card&&!data.products.length&&!company&&<div className="relative flex aspect-[1.85] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-[#191740] via-[#38318a] to-[#6961ec] p-6 text-white">
    <span aria-hidden className="absolute -right-14 -top-20 h-72 w-72 rounded-full border-[36px] border-white/10"/>
    <strong className="font-heading text-xl tracking-tight">raviion</strong>
    <div><p className="text-xs uppercase tracking-widest text-white/75">Card preview</p>
    <p className="mt-1 text-lg font-semibold">Virtual card · Coming soon</p></div>
  </div>}
  {data&&!card&&!data.products.length&&!company&&<FeaturePreview kind="card" open soon={false}/>}
  {data&&(data.products.length||card?.enabled?<p className="rounded-xl bg-amber-50 p-3">Simulation only · No real cards, shipping or payments.</p>:company?<p>New card orders are unavailable.</p>:card?<p>New cards · Coming soon</p>:null)}
  {notice&&<p role="status" className="rounded-xl bg-white p-4 font-semibold">{notice}</p>}
  {data&&<fieldset disabled={busy} className="flex min-w-0 flex-col gap-3">
   {!mode&&data.products.length>0&&<button className={button} onClick={()=>show("issue")}>{company?"Assign expense card":"Order a test card"}</button>}
   {mode==="issue"?<>
    <h2 className="text-lg font-bold">Review card order</h2>
    <label>Product<select className={field} value={item?.id??""} onChange={e=>{choose(e.target.value);confirm(false);setPin("");}}>
      {!item&&<option value="">Choose a product</option>}{data.products.map(p=><option key={p.id} value={p.id}>{p.name} · {p.form}</option>)}
    </select></label>
    {item&&<>
     <FeesView code={item.currency} f={item.fees} linked={item.linked}/>
     <p>Funding source · {company?"Business":"Personal"} {item.currency} wallet. The issue fee stays reserved until a decision.</p>
     {company&&<><label>Verified cardholder<select className={field} value={holder} onChange={e=>assign(e.target.value)}>
       <option value="">Select team member</option>{data.people.map(x=><option key={x.id} value={x.id}>{x.full_name} · {x.id.slice(0,6)}</option>)}</select></label>
       <label>Expense label<input className={field} value={label} maxLength={60} onChange={e=>setLabel(e.target.value)}/></label>
       <label>Cost centre for an additional card<select className={field} value={costCentre} onChange={e=>setCostCentre(e.target.value)}>
         <option value="">Select cost centre</option>{data.costCentres?.map(centre=><option key={centre.id} value={centre.id}>{centre.name}</option>)}
       </select></label>
       <label>Reason if this holder already has a card<textarea className={field} maxLength={300} value={exceptionReason} onChange={e=>setExceptionReason(e.target.value)}/></label></>}
     {item.form==="physical"&&addressField}{controls}{pinField}
     <button className={green} disabled={pin.length!==4||company&&!holder||item.form==="physical"&&!address} onClick={()=>act("issue",{...limits,product:item.id,holder,label,...(company?{exceptionReason,costCentre}:{}),price:item.price,address:address?"lab-address-1":undefined})}>Reserve {cash(item.currency,item.fees.issue)} and order</button>
    </>}
   </>:card&&<>
    {data.cards.length>1&&!mode&&<label>Choose a card<select className={field} value={card.id} onChange={e=>{pick(e.target.value);show("");}}>
     {data.cards.map(c=><option key={c.id} value={c.id}>{c.label||c.form} · {c.currency} •••• {c.ending} · {c.state}</option>)}</select></label>}
    <CardFace card={card} business={company}/>
    {closed&&<ServiceNote kind={card.state}/>}
    {!closed&&!card.enabled&&<ServiceNote kind="offline"/>}
    {card.shipping&&<p>Delivery · {card.shipping}</p>}
    {card.pending.map(op=><div className="grid gap-2" key={op.id}><ServiceNote kind={op.action}/><span className="break-all">Reference {op.id} · {op.state}</span>
      {op.review?<p>Awaiting independent card review</p>:<button className={field} onClick={()=>act("check",{instruction:op.id})}>Check issuer status</button>}</div>)}
    {!closed&&!mode&&<>
     {card.history.some(x=>x.action==="repeated_declines_freeze_available")&&<ServiceNote kind="declines"/>}
     {card.blocked&&card.state==="active"&&!card.pending.length&&<p>Local block remains in place. Contact support to confirm issuer status.</p>}
     {!card.blocked&&<button className={button} onClick={()=>act("freeze")}>Freeze immediately</button>}
     {!card.lost&&<button className={field+" text-red-700"} onClick={()=>act("lost")}>Report lost and block</button>}
     {card.enabled&&!card.pending.length&&<>
      {card.mine&&card.state==="delivered"&&!card.blocked&&<button className={green} onClick={()=>show("activate")}>Activate received card</button>}
      {card.mine&&active&&<button className={field} onClick={()=>show("review")}>Check protected details</button>}
      {data.manager&&<>
       {card.blocked&&!card.lost&&["frozen","delivered"].includes(card.state)&&<button className={green} onClick={()=>show("unfreeze")}>Unfreeze</button>}
       {active&&!card.wallet_linked&&<button className={green} onClick={()=>show("load")}>Add money</button>}
       <div className="grid grid-cols-1 gap-2 rounded-2xl bg-white p-3 raviion-card-shadow">
       <button className={field} onClick={()=>show("controls")}>Spending limits and categories</button>
       <button className={field} onClick={()=>show("replace")}>Replace card</button>
       <button className={field} onClick={()=>show("close")}>Close card</button>
       </div>
      </>}
     </>}
    </>}
    {mode&&mode!=="dispute"&&<>
      {mode==="load"&&<><label>Load amount · Minimum {cash(card.currency,card.fees.minimum)}<input className={field} inputMode="decimal" value={value} onChange={e=>setValue(e.target.value)}/></label><LoadView code={card.currency} n={amount} fee={fee}/></>}
      {mode==="controls"&&controls}
      {mode==="replace"&&<><p>Replacement fee · {cash(card.currency,card.fees.replacement)}. Your existing card will be blocked.</p>{company&&<p>Settled purchases and disputes stay in card history. Clear outstanding authorisations and refunds before replacing the card.</p>}{card.form==="physical"&&addressField}</>}
      {mode==="close"&&<p>After issuer confirmation, any remaining card funds return to the original wallet. Pending purchases, refunds and disputes must be resolved first.</p>}
      {mode==="review"&&<p>Only masked details are available in this simulation. Full reveal requires an issuer-hosted component.</p>}
      {pinField}
      <button className={green} disabled={pin.length!==4||mode==="load"&&amount<card.fees.minimum||mode==="replace"&&card.form==="physical"&&!address}
       onClick={()=>act(mode,mode==="controls"?limits:mode==="load"?{amount,total:amount+fee}:mode==="replace"?{address:address?"lab-address-1":undefined}:{})}>Confirm {mode}</button>
    </>}
    {mode==="dispute"&&<><label>Reason<select className={field} value={reason} onChange={e=>setReason(e.target.value)}><option value="unrecognized">Unrecognised payment</option><option value="duplicate">Duplicate payment</option><option value="not_received">Goods not received</option></select></label>
     <p>Opens a case for review. No fee is taken on submission.</p><button className={button} onClick={()=>act("dispute",{purchase,reason})}>Submit dispute</button></>}
    {!mode&&<>
     <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white p-4 raviion-card-shadow"><div>Per purchase<strong className="mt-1 block break-words">{cash(card.currency,card.per_purchase)}</strong></div><div>Monthly limit<strong className="mt-1 block break-words">{cash(card.currency,card.monthly)}</strong></div></div>
     <p>{card.categories.join(" · ")}</p>
     <details><summary className="cursor-pointer rounded-xl bg-white p-4 font-semibold">Fee schedule</summary><FeesView code={card.currency} f={card.fees} linked={card.wallet_linked}/></details>
     <h3 className="mt-2 text-base font-bold">Purchases and refunds</h3>
     {card.purchases.map(p=><div className="rounded-xl bg-white p-3" key={p.id}>{p.category} · Settled {cash(card.currency,p.captured)} · Refunded {cash(card.currency,p.refunded)} · Pending refund {cash(card.currency,p.due)}
       {company&&p.generation!==undefined&&card.generation!==undefined&&p.generation<card.generation&&<p>Previous card · Issue {p.generation}</p>}
       {p.claim?<p>Dispute · {p.claim.replace(/_/g," ")}</p>:p.captured>p.refunded&&<button className={field} onClick={()=>{setPurchase(p.id);show("dispute");}}>Dispute purchase</button>}</div>)}
     <h3 className="mt-2 text-base font-bold">Activity</h3>
     {card.history.map((x,i)=><div key={i} className="flex flex-wrap justify-between gap-2 rounded-xl bg-white p-3"><span>{x.action.replace(/_/g," ")}<br/><small>{new Date(x.created_at).toLocaleString()}</small></span>{Number(x.amount)>0&&<strong>{cash(card.currency,x.amount)}</strong>}</div>)}
    </>}
   </>}
   {mode&&<button className={field} onClick={()=>show("")}>Cancel</button>}
   <button className={field} onClick={()=>{show("");refresh().catch(()=>say("Refresh unavailable."));}}>Refresh cards</button>
  </fieldset>}
  <Link className="py-3 underline" href="/support">Card support</Link>
 </section>;
}
