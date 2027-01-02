"use client";
import {useEffect,useState,useRef} from "react";
import {usePathname,useSearchParams,useRouter} from "next/navigation";
import Link from "next/link";
import {PageHeader} from "./PageHeader";
import {useBalancePrivacy} from "./BalancePrivacy";
import {WalletHero} from "./BalanceHero";
import {Tiles} from "./V7Panels";
import {BANKS,matchesBank} from "@/lib/payout/banks";
import {parseNaira} from "@/lib/wallet/parseNaira";
import {exchange,walletQuote,walletCodes,walletKey,isWallet,type WalletCode,type Currency,type Rates} from "@/lib/demo/exchange";
import {countries,destinationCurrency} from "@/lib/demo/countries";
import {payable,paymentQuote,invoiceCurrencyAllowed} from "@/lib/demo/servicePayment";
import {findProduct,products} from "@/lib/demo/products";
import {choices,actions,price,ready,type Action,type Area,type Desk,type Receipt,type Snapshot} from "@/lib/demo/catalog";


const routes:Record<string,Action[]>={
 "/wallet/fund":["fund"],"/wallet/withdraw":["withdraw"],"/wallet/money":["send","abroad","convert","sell","request","collect","virtual"],
 "/settings/payout":["withdraw"],"/wallet/naira-account":["virtual","fund","send"],"/wallet/dollar-account":["convert","sell","abroad"],
 "/wallet/recurring":["schedule","run","cancel"],"/wallet/goals":["save","release"],
 "/cards":["issue","spend","freeze","unfreeze","limit"],"/cards/new":["issue","spend","freeze","unfreeze","limit"],
 "/buy/airtime":["airtime"],"/buy/data":["data"],"/buy/electricity":["electricity"],"/buy/cable":["cable"],
 "/buy/betting":["betting"],"/buy/exam-pin":["exam"],"/buy/gift-card":["gift"],"/buy/intl-topup":["international"],
 "/buy/data-topup":["roaming"],"/buy/router-mifi":["router"],"/education":["tuition","fees","exam"],
 "/voice":["call"],"/marketplace":["esim","install","renew","market"],"/esim":["esim","install","renew"],"/agent":["agentFund","sale","commission"],

};
const labels:Partial<Record<Action,string>>={send:"Local transfer",convert:"Convert currency",issue:"Create card",virtual:"Receive money",sell:"Convert to naira",abroad:"International transfer"};
const label=(a:Action)=>labels[a]??actions[a];
const money=(n:number,currency="NGN")=>new Intl.NumberFormat("en-NG",{style:"currency",currency}).format(n/100);
const field="mt-1 w-full rounded-xl border border-indigo/20 bg-white px-3 py-3 text-base text-indigo";
const button="w-full rounded-xl bg-indigo px-4 py-3 font-bold text-white disabled:opacity-50";
type Data=Desk&{preferred?:WalletCode;rates:Rates;hasPin:boolean;account?:string};
type Bank={bank_code:string;bank_name:string;account_number_last4:string;account_name:string};
export function balances(s:Snapshot){
 return [{currency:"NGN" as const,flag:"🇳🇬",minor:s.balance},{currency:"USD" as const,flag:"🇺🇸",minor:s.usd},
 {currency:"GBP" as const,flag:"🇬🇧",minor:s.gbp??0},{currency:"EUR" as const,flag:"🇪🇺",minor:s.eur??0}];
}
const activityFilters = ["All","Money in","Money out","Pending","Failed"] as const;
const receiptTime = new Intl.DateTimeFormat("en-GB", {
  timeZone:"Africa/Lagos",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"
});

function ActivityRow({item:r,short,expanded}:{expanded:boolean;item:Receipt;short:boolean}){
 const [copyStatus,setCopyStatus]=useState("");
 const status=r.status??"confirmed";
 const direction=r.creditedAfter!==undefined?"Money in":r.sourceAfter!==undefined?"Money out":r.delta>0?"Money in":r.delta<0?"Money out":"No naira movement";
 async function copyReference(){
   try{await navigator.clipboard.writeText(r.ref);setCopyStatus("Copied");}
   catch{setCopyStatus("Select the reference to copy it manually.");}
 }
 return <details open={expanded} className="border-b border-indigo/10 text-sm">
   <summary className="flex cursor-pointer list-none items-center gap-2 py-4">
    <span aria-hidden className={"grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg "+(r.delta>0?"bg-green-50 text-green-800":"bg-indigo/5 text-indigo")}>
      {status==="pending"?"…":status==="failed"?"!":r.creditedAfter!==undefined?"↙":r.sourceAfter!==undefined?"↗":r.delta>0?"↙":r.delta<0?"↗":"•"}
    </span>
    <span className="min-w-0 flex-1"><strong>{label(r.action)}</strong>
      <small className="block text-text-secondary">{receiptTime.format(new Date(r.at))} WAT</small>
    </span>
    <span className="max-w-[45%] break-words text-right">
      <strong className="tabular-nums">{money(r.amount,r.currency)}</strong>
      <small className={"block capitalize "+(status==="failed"?"text-red-700":status==="pending"?"text-amber-800":"text-text-secondary")}>{status}</small>
    </span>
    <span aria-hidden>⌄</span>
   </summary>
   <div className="mb-3 grid gap-2 break-words rounded-xl bg-indigo/5 p-3">
    <b>Simulated receipt</b>{r.billAmount&&<p>Bill · {money(r.billAmount,r.billCurrency)} paid from {r.currency}</p>}<p>{r.detail}</p>
    <p>{direction} · {r.creditedAfter!==undefined||r.sourceAfter!==undefined?money(r.amount,r.currency):money(r.delta)}{r.method?" · "+r.method:""}</p>
    {!short&&<p>Balance after transaction {r.creditedAfter!==undefined?money(r.creditedAfter,r.currency):r.sourceAfter!==undefined?money(r.sourceAfter,r.currency):money(r.balance)}</p>}
    <p className="select-all break-all">{r.ref}</p>
    <button type="button" onClick={copyReference} className="min-h-11 text-left font-bold underline">Copy reference</button>
    <span role="status">{copyStatus}</span>
    {short&&<Link href={"/transactions?ref="+encodeURIComponent(r.ref)}>View in activity →</Link>}
   </div>
 </details>;
}

export function Activity({items,short=false,reference=""}:{items:Receipt[];short?:boolean;reference?:string}){
 const [search,setSearch]=useState(reference);
 const [filter,setFilter]=useState<typeof activityFilters[number]>("All");
 const term=search.trim().toLowerCase();
 const visible=items.filter(r=>{
   const status=r.status??"confirmed";
   const match=filter==="All"||(filter==="Money in"&&(r.creditedAfter!==undefined||(r.sourceAfter!==undefined?r.action==="convert":r.delta>0)))||(filter==="Money out"&&(r.sourceAfter!==undefined||r.delta<0))||filter.toLowerCase()===status;
   return match&&[label(r.action),r.ref,status,r.detail,r.method,r.currency??"NGN",money(r.amount,r.currency),(r.amount/100).toFixed(2)]
    .join(" ").toLowerCase().includes(term);
 });
 return <section className="rv-panel">
   <div className="v7-between"><h2>{short?"Recent activity":"Transaction history"}</h2>{short&&<Link href="/transactions">View all</Link>}</div>
   {!short&&<>
    <input type="search" aria-label="Search activity" className={field} placeholder="Search amount, product or reference" value={search} onChange={e=>setSearch(e.target.value)}/>
    <div role="group" aria-label="Filter activity" className="my-3 flex flex-wrap gap-2">
      {activityFilters.map(f=><button type="button" key={f} aria-pressed={f===filter} onClick={()=>setFilter(f)}
        className={"min-h-11 rounded-xl px-3 text-sm font-semibold "+(f===filter?"bg-indigo text-white":"bg-indigo/5 text-indigo")}>{f}</button>)}
    </div>
    <div className="v7-between text-xs"><span role="status">{visible.length} of {items.length} recent records</span>
     {(search||filter!=="All")&&<button type="button" className="min-h-11 underline" onClick={()=>{setSearch("");setFilter("All");}}>Clear filters</button>}
    </div>
   </>}
   {!visible.length&&<p className="py-4 text-sm">{search||filter!=="All"?"No matching activity.":"Your transactions will appear here."}</p>}
   {visible.slice(0,short?5:50).map(r=><ActivityRow key={r.ref} item={r} short={short} expanded={!short&&search===r.ref}/>)}
 </section>;
}
export function PaymentRoute({children,sample}:{sample:boolean;children:React.ReactNode}){
 const path=usePathname(),search=useSearchParams();
 if(!sample||(["/transactions","/education","/agent"].includes(path)&&search.get("records")==="original"))return children;
 const list=routes[path]??(path.startsWith("/cards/")?routes["/cards"]:undefined)??(path.startsWith("/wallet/global-account/")?routes["/wallet/dollar-account"]:undefined);
 const tab=search.get("tab");
 const start=tab==="Exchange"?"convert":tab==="Request"?"request":tab==="Receive"?"virtual":tab==="International"?"abroad":undefined;
 if(!list&&!["/transactions","/wallet/history","/wallet/activity"].includes(path))return children;
 return <Flow from={search.get("currency")} key={path+search.toString()} path={path} list={list??[]} start={start} reference={search.get("ref")??""}/>;
}
function ReceivingAccount({account,link=false}:{account:string;link?:boolean}){
 const [note,notify]=useState("");
 async function copy(){
  try{await navigator.clipboard.writeText(account);notify("Account number copied.");}
  catch{notify("Select the number above to copy it.");}
 }
 return <section className="rounded-2xl border border-indigo/10 bg-white p-4 text-indigo">
  <div className="v7-between"><h2 className="font-semibold">Naira virtual account</h2><span className="rounded-full bg-indigo/5 px-2 py-1 text-xs font-bold">Simulation</span></div>
  <p className="mt-2 text-sm">Raviion Test Bank · NGN</p>
  <div className="v7-between my-2"><strong className="select-all text-2xl tracking-wide tabular-nums">{account}</strong>
  <button type="button" onClick={copy} className="rounded-xl border border-indigo/20 px-3 py-2 text-sm font-bold">Copy</button></div>
  <p className="text-xs" role="status">{note||"For simulated deposits only. Never send real money."}</p>
  {link&&<Link className="mt-3 block rounded-xl bg-indigo py-3 text-center font-bold text-white" href="/wallet/naira-account">Receive by bank transfer</Link>}
 </section>;
}
export function SampleWallet({initial,children,account,preferredCurrency}:{preferredCurrency?:string;account:string;initial:Desk;children:React.ReactNode}){
 const privacy=useBalancePrivacy();
 return <main><PageHeader title="Wallets" backHref="/home"/><div className="v7-stack">
 <WalletHero simulated preferredCurrency={preferredCurrency} privacy={privacy} balances={balances(initial.state)} walletAllowed streak={0}/>
 <ReceivingAccount account={account} link/>
 <section className="rv-panel"><Tiles items={[
 ["Withdraw","/wallet/withdraw","arrow-up-right"],["Convert","/wallet/money?tab=Exchange","arrow-left-right"],
 ["Activity","/transactions","history"],["Goals","#goals","target"],["Local transfer","/wallet/money?tab=Send","landmark"],
 ["International","/wallet/money?tab=International","globe"],["Request","/wallet/money?tab=Request","receipt"],["Recurring","/wallet/recurring","repeat"]]}/></section>
 <section className="rv-panel v7-menu"><h2>Your accounts</h2>{balances(initial.state).map(b=><Link key={b.currency} href={b.currency==="NGN"?"/wallet/naira-account":b.currency==="USD"?"/wallet/dollar-account":"/wallet/global-account/"+b.currency}>
 <span className="flex-1">{b.flag} {b.currency}</span><b>{privacy[0]?"••••••":money(b.minor,b.currency)}</b></Link>)}</section>
 <Activity items={initial.history} short/>
 <div id="goals" className="scroll-mt-20">{children}</div></div></main>;
}
const inputs:Partial<Record<Action,string>>={airtime:"Mobile number",data:"Mobile number",international:"International phone",roaming:"International phone",
 router:"Router number",betting:"Customer ID",electricity:"Meter number",cable:"Decoder number",fees:"Student reference",tuition:"Student reference",request:"Phone number",
 abroad:"Destination account",send:"Account number",withdraw:"Account number"};
function Flow({path,list,start,business=false,reference,from}:{from?:string|null;reference?:string;path:string;list:Action[];start?:Action;business?:boolean}){
 const area:Area=business?"business":path==="/agent"?"agent":"personal";
 const endpoint=business?"/api/business/payment-tests?area=business":"/api/demo?area="+area;
 const router=useRouter();
 const [data,set]=useState<Data>(),[selected,choose]=useState<Action>(start&&list.includes(start)?start:list[0]);
 const [payer,setPayer]=useState<WalletCode|undefined>();
 const [invoiceCode,setInvoiceCode]=useState<WalletCode>("NGN");
 const [source,setSource]=useState<WalletCode>(isWallet(from)?from:"NGN");
 const [destination,setDestination]=useState<WalletCode>(isWallet(from)&&from!=="NGN"?"NGN":"USD");
 const [country,setCountry]=useState(path==="/esim"||path==="/marketplace"?"GB":"NG");
 const [recipientCountry,setRecipientCountry]=useState("");
 const [planId,setPlan]=useState("");
 const [search,filter]=useState("");
 const [savedIndex,selectSaved]=useState("");
 const [amount,enter]=useState(""),[number,setNumber]=useState(""),[bank,setBank]=useState(""),[banks,loadBanks]=useState<Bank[]>([]);
 const [currency,setCurrency]=useState<Currency>(path.endsWith("GBP")?"GBP":path.endsWith("EUR")?"EUR":"USD");
 const [pin,setPin]=useState(""),[review,confirm]=useState(false),[busy,wait]=useState(false),[error,say]=useState(""),[reveal,show]=useState(false);
 const [option,pick]=useState(0),[receipt,done]=useState<Receipt>(),[checked,stamp]=useState(0);
 const lock=useRef(false),key=useRef("");
 useEffect(()=>{
   const controller=new AbortController();
   const init={signal:controller.signal,cache:"no-store" as const};
   fetch(endpoint,init).then(async r=>{
    if(r.status===401){router.replace((business?"/business-login":"/login")+"?next="+encodeURIComponent(path));return;}
    if(!r.ok)throw Error();
    set(await r.json());stamp(Date.now());
   }).catch(()=>{if(!controller.signal.aborted)say("Could not load this account. Refresh to retry.");});
   if(path==="/wallet/withdraw"||path==="/wallet/money"||path==="/settings/payout")fetch("/api/bank-accounts",init).then(r=>r.json()).then(v=>loadBanks(v.accounts??[])).catch(()=>{});
   return ()=>controller.abort();
 },[endpoint,business,path,router]);
 if(!data)return <div className="rv-panel" role="status">{error||"Loading account…"}</div>;
 const {state:s,rates,history,hasPin}=data;
 const pending=s.pending;
 const available=list.filter(a=>ready(a,s,checked));
 const action=pending?.action??(available.includes(selected)?selected:available[0]??list[0]);
 const catalogue=area==="personal"&&["esim","international","roaming","fees","tuition","data","airtime","router"].includes(action);
 const globalMarket=["esim","international","roaming","fees","tuition"].includes(action);
 const plans=catalogue?products(action,globalMarket?country:"NG"):[];
 const activePlan=findProduct("esim",s.esimPlan);
 const plan=action==="renew"?activePlan:plans.find(p=>p.id===planId);
 const service=area==="personal"&&payable.includes(action);
 const payFrom=action==="run"?s.scheduleWallet??"NGN":payer??(isWallet(from)?from:data.preferred??"NGN");
 const variableCurrency=service&&!plan?.minor&&invoiceCurrencyAllowed(action);
 const billCurrency=plan?.minor?plan.currency??"NGN":variableCurrency?invoiceCode:"NGN";
 const fixed=action?pending?.amount??plan?.minor??(catalogue?undefined:price(action,s)):undefined,n=fixed??parseNaira(amount)??0;
 const quote=service?paymentQuote(n,payFrom,billCurrency,rates):undefined;
 const availableFunds=s[walletKey[payFrom]]??0;
 const summary=quote&&<div className="grid gap-2 rounded-2xl bg-indigo/5 p-4 text-sm">
   <div className="v7-between"><span>Bill amount</span><b>{money(n,billCurrency)}</b></div>
   {payFrom!==billCurrency&&<p>1 {payFrom} = {quote.rate.toLocaleString("en-GB",{maximumSignificantDigits:7})} {billCurrency} · {Number((quote.spread*100).toFixed(4))}% spread included</p>}
   <div className="v7-between"><span>{action==="schedule"?"Estimated debit":"Total debit"} · {payFrom}</span><strong>{money(quote.debit,payFrom)}</strong></div>
   {action==="schedule"?<p>Review the current rate when you run this top-up.</p>:quote.debit>availableFunds?<p role="alert">Insufficient {payFrom} balance</p>:<div className="v7-between"><span>Balance after payment</span><b>{money(availableFunds-quote.debit,payFrom)}</b></div>}
 </div>;
 const fx=["convert","abroad","sell"].includes(action),domestic=["withdraw","send"].includes(action);
 const pair=area==="personal"&&path==="/wallet/money"&&(action==="convert"||action==="abroad");
 const funding=area==="personal"&&(action==="fund"||action==="virtual");
 const depositCode=pending?pending.depositCode:funding?source:undefined;
 const code=funding?(depositCode??"NGN"):pair?source:action==="sell"?currency:"NGN",quoted=pair?walletQuote(n,rates,source,destination):fx?exchange(n,rates,currency,action==="sell"):0;
 const title=path.startsWith("/cards")?"My cards":path==="/wallet/money"?"Send & convert":list.length?label(action):"Activity";
 const saved=[...banks.map(b=>({code:b.bank_code,name:b.bank_name,ending:b.account_number_last4})),...(s.banks??[]).map(b=>({...b,name:BANKS.find(x=>x.code===b.code)?.name??"Bank"}))];
 const bankList=BANKS.filter(b=>matchesBank(b,search));
 const method=pending||action==="virtual"?"transfer":action==="fund"?(option===1?"transfer":"card"):action==="spend"?"card":"wallet";
 function reset(a:Action){
  setInvoiceCode("NGN");setPlan("");choose(a);confirm(false);setPin("");say("");done(undefined);enter("");setNumber("");setBank("");selectSaved("");filter("");pick(0);if(a==="abroad"){const destination=path.endsWith("GBP")?"GBP":path.endsWith("EUR")?"EUR":"USD";setCurrency(destination);pick(["USD","GBP","EUR"].indexOf(destination));}
 }
 async function submit(scenario:string){
   if(lock.current||!data)return;
   lock.current=true;wait(true);say("");
   try{
    const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key.current},
      body:JSON.stringify({action,payment:quote?{payFrom,billCurrency,debit:quote.debit}:undefined,recipientCountry:action==="abroad"?recipientCountry:undefined,depositCode,amount:n,option:pending?.option??(action==="sale"?option:0),revision:data.revision,method,scenario,pin,
       bank:domestic?bank:undefined,ending:inputs[action]?number.slice(-4):undefined,source:pair?source:undefined,destination:pair?destination:undefined,currency:fx&&!pair?currency:undefined,quoted:fx?quoted:undefined,
       planId:catalogue?plan?.id:undefined,selection:pair||catalogue?undefined:choices[action]?.[option]})});
    const result=await r.json();
    if(!r.ok){say(result.error??"Check the details and try again.");return;}
    set({...data,...result});stamp(Date.parse(result.receipt.at));reset(action);done(result.receipt);router.refresh();
   }catch{say("Check activity before retrying. The response did not arrive.");}
   finally{setPin("");wait(false);lock.current=false;}
 }
 function proceed(){
   if(!action||!available.includes(action)&&!pending){say("Choose another action.");return;}
   if(action==="abroad"&&destinationCurrency(recipientCountry)!==(pair?destination:currency)){say("Choose a country that accepts the destination currency.");return;}
   if(catalogue&&!plan){say("Select a provider or plan.");return;}
   if((fixed===undefined&&!n)||n>100000000){say("Enter a positive amount up to 1,000,000.");return;}
   if(service&&!quote){say("Check the amount and exchange rate.");return;}
   if(quote&&action!=="schedule"&&quote.debit>availableFunds){say("Choose a funded wallet.");return;}
   if(domestic&&!bank){say("Choose your bank.");return;}
   if(inputs[action]&&!savedIndex&&!(domestic?/^\d{10}$/:/^\d{4,20}$/).test(number)){say(domestic?"Enter the ten-digit account number.":"Check the "+inputs[action]?.toLowerCase()+".");return;}
   if(pair&&n>(s[walletKey[source]]??0)){say("Insufficient "+source+" balance.");return;}
   if(fx&&!quoted){say("Increase the amount to receive at least one minor unit.");return;}
   say("");setPin("");key.current=crypto.randomUUID();confirm(true);
 }
 const card=path.startsWith("/cards");
 const body=<div className="v7-stack">
  {card&&s.card!=="none"&&<section className="raviion-hero rounded-3xl bg-indigo p-6 text-white">
    <div className="flex justify-between"><strong>raviion</strong><span>Virtual · {s.card}</span></div>
    <p className="my-6 font-mono text-lg">{reveal?"4242 4242 4242 4242":"•••• •••• •••• 4242"}</p>
    <div className="flex justify-between"><span>Sample holder</span><span>{reveal?"12/34 · CVV 123":"••/•• · •••"}</span></div>
    <button className="my-3 underline" onClick={()=>show(!reveal)}>{reveal?"Hide details":"Show card details"}</button>
    <p>Spent {money(s.spent)} of {money(s.limit)}</p></section>}
  {receipt&&<section className="rv-panel" role="status"><h2>{label(receipt.action)} · {receipt.status}</h2>
    <strong>{money(receipt.amount,receipt.currency)}</strong>{receipt.billAmount&&<p>Bill · {money(receipt.billAmount,receipt.billCurrency)} paid from {receipt.currency}</p>}<p>{receipt.detail}</p><p>{receipt.ref}</p>
    <p>Balance {receipt.creditedAfter!==undefined?money(receipt.creditedAfter,receipt.currency):receipt.sourceAfter!==undefined?money(receipt.sourceAfter,receipt.currency):money(receipt.balance)}</p><button className="mt-3 underline" onClick={()=>done(undefined)}>Done</button></section>}
  {list.length>0&&(!receipt||pending)&&<section className="rv-panel grid gap-4">
    <div className="v7-between"><b>{area==="agent"?"Simulated float":"Simulated balance"}</b><strong>{service?money(availableFunds,payFrom):money(s[walletKey[code]]??0,code)}</strong></div>
    {path==="/wallet/goals"&&<p>Set aside {money(s.savings??0)}</p>}
    {code==="NGN"&&data.account&&(action==="virtual"||(action==="fund"&&(option===1||pending)))&&<ReceivingAccount account={data.account}/>}
    {path==="/esim"&&s.installedPlans?.filter(p=>p.expires>checked).map((p,i)=>{
     const old=findProduct("esim",p.id);
     return <p key={i}>{old?old.country+" · "+old.label:"Travel eSIM"} · installed · Expires {new Date(p.expires).toLocaleDateString("en-GB")}</p>;
    })}
    {path==="/esim"&&s.esim!=="none"&&<p>{activePlan?activePlan.country+" · "+activePlan.label:"Travel eSIM"} · {s.esim} · Expires {new Date(s.expires).toLocaleDateString("en-GB")}</p>}
    {action==="spend"&&<p>Sample supermarket · Visa ending 4242</p>}
    {action==="virtual"&&!pending&&<p>Enter the amount to receive. Review it, then confirm the incoming transfer to credit your test balance.</p>}
    {action==="issue"&&<p>NGN virtual Visa · No issuance fee · ₦50,000 starting limit</p>}
    {action==="release"&&<p>Available savings {money(s.savings??0)}</p>}
    {action==="request"&&<p>Request funds from a sample contact. You can receive the request under Send & convert.</p>}
    {area==="agent"&&<p>Commission {money(s.commission)}</p>}
    {!review&&!pending&&available.length>1&&<div className="flex flex-wrap gap-2">{available.map(a=><button key={a} aria-pressed={a===action} className={"rounded-xl px-3 py-2 text-sm font-bold "+(a===action?"bg-indigo text-white":"bg-indigo/5")} onClick={()=>reset(a)}>{label(a)}</button>)}</div>}
    <h2>{label(action)}</h2>
    {!hasPin?<Link className={button} href={(business?"/business-account/settings/pin":"/settings/pin")+"?next="+encodeURIComponent(path)}>Set transaction PIN</Link>:
     review?<form className="grid gap-3" onSubmit={e=>{e.preventDefault();void submit(pending?"receive":method==="transfer"?"pending":"approve");}}>
      {summary??<strong className="text-2xl">{money(n,code)}</strong>}
      <p>{action==="abroad"&&recipientCountry+" · "}{plan?plan.country+" · "+plan.label:pair?source+" → "+destination:choices[action]?.[option]} {savedIndex?saved.find(b=>b.code===bank&&b.ending===number)?.name:bankList.find(b=>b.code===bank)?.name} {number&&"•••• "+number.slice(-4)}</p>
      {fx&&<p>{action==="abroad"?"Recipient gets":"You receive"} {money(quoted,pair?destination:action==="sell"?"NGN":currency)}</p>}
      <label>Transaction PIN<input type="password" inputMode="numeric" autoComplete="off" className={field} value={pin} maxLength={4} onChange={e=>setPin(e.target.value.replace(/\D/g,""))}/></label>
      <button className={button} disabled={busy||pin.length!==4}>{busy?"Processing…":pending?"Confirm receipt":"Confirm"}</button>
      {pending&&<button type="button" disabled={busy||pin.length!==4} onClick={()=>void submit("reject")}>Reject transfer</button>}
      <button type="button" disabled={busy} onClick={()=>{confirm(false);setPin("");say("");}}>Back</button>
     </form>:<>
      {pending?<p>Bank transfer pending · {money(n)}</p>:<>
       {service&&<label>Pay from<select aria-label="Pay from" className={field} value={payFrom} disabled={action==="run"} onChange={e=>{if(isWallet(e.target.value))setPayer(e.target.value);say("");}}>
        {walletCodes.map(c=><option key={c} value={c}>{c} · {money(s[walletKey[c]]??0,c)}</option>)}
       </select></label>}
       {domestic&&<>
        {saved.length>0&&<label>Saved accounts<select className={field} value={savedIndex} onChange={e=>{const i=e.target.value,b=saved.find(x=>x.code+"-"+x.ending===i);selectSaved(i);filter("");setBank(b?.code??"");setNumber(b?.ending??"");}}>
          <option value="">Select account</option>{saved.map((b,i)=><option key={i} value={b.code+"-"+b.ending}>{b.name} · •••• {b.ending}</option>)}</select></label>}
        {!savedIndex&&<><label>Search banks<input type="search" className={field} placeholder="Bank name or code" value={search}
          onChange={e=>{filter(e.target.value);setBank("");}}/></label>
          <label>Bank<select className={field} value={bank} onChange={e=>setBank(e.target.value)}><option value="">{bankList.length?"Choose bank ("+bankList.length+")":"No matching banks"}</option>{bankList.map(b=><option key={b.code} value={b.code}>{b.name}</option>)}</select></label></>}
       </>}
       {funding&&!pending&&<label>Destination wallet<select className={field} value={source} onChange={e=>{if(isWallet(e.target.value)){setSource(e.target.value);enter("");say("");}}}>{walletCodes.map(c=><option key={c}>{c}</option>)}</select></label>}
       {pair&&<>
        <label>From wallet<select className={field} value={source} onChange={e=>{const v=e.target.value;if(isWallet(v)){if(v===destination)setDestination(source);setSource(v);setNumber("");say("");}}}>{walletCodes.map(c=><option key={c}>{c}</option>)}</select></label>
        <p>Available {money(s[walletKey[source]]??0,source)}</p>
        <label>Destination<select className={field} value={destination} onChange={e=>{const v=e.target.value;if(isWallet(v)){setDestination(v);setNumber("");say("");}}}>{walletCodes.filter(c=>c!==source).map(c=><option key={c} value={c}>{c} · {({GBP:"United Kingdom",USD:"United States",EUR:"Euro area",NGN:"Nigeria"})[c]}</option>)}</select></label>
        <p>Spread {Number((rates.spread*100).toFixed(4))}% included in the quote</p>
       </>}
       {action==="abroad"&&<label>Recipient country<select className={field} value={recipientCountry} onChange={e=>{
        const v=e.target.value,c=destinationCurrency(v);setRecipientCountry(v);setNumber("");say("");
        if(c&&pair&&c!==source)setDestination(c);
        if(c&&!pair&&c!=="NGN"){setCurrency(c);pick(["USD","GBP","EUR"].indexOf(c));}
       }}><option value="">Choose a country</option>{countries.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select>
       {recipientCountry&&destinationCurrency(recipientCountry)!==(pair?destination:currency)&&<span role="status">This route is unavailable for the selected wallets.</span>}</label>}
       {catalogue&&<>
         {globalMarket&&<label>Country or territory<select className={field} value={country} onChange={e=>{setCountry(e.target.value);setPlan("");enter("");setNumber("");say("");}}>
           {countries.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}
         {plans.length?<label>{action==="esim"?"Airalo data plan":action==="fees"||action==="tuition"?"School or fee":"Network or plan"}
           <select className={field} value={planId} onChange={e=>{setPlan(e.target.value);enter("");say("");}}>
            <option value="">Choose an option</option>
            {plans.map(p=><option key={p.id} value={p.id}>{p.label}{p.minor?" · "+money(p.minor,p.currency):""}</option>)}
           </select></label>:<p role="status">No plans listed here yet. Choose another country.</p>}
         {plan?.url&&<a className="underline" href={plan.url} target="_blank" rel="noreferrer">Check provider pricing</a>}
       </>}
       {!catalogue&&!pair&&choices[action]&&<label>{action==="fund"?"Payment method":action==="abroad"?"Destination":"Provider or plan"}<select className={field} value={option} onChange={e=>{pick(Number(e.target.value));if(action==="abroad")setCurrency((["USD","GBP","EUR"] as const)[Number(e.target.value)]);}}>{choices[action]?.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>}
       {action==="fund"&&!option&&<p>Visa •••• 4242 · 12/34</p>}
       {inputs[action]&&!savedIndex&&<label>{inputs[action]}<input inputMode="numeric" autoComplete="off" className={field} maxLength={20} value={number} onChange={e=>setNumber(e.target.value.replace(/\D/g,""))}/><small>Use a fictional number. Only the last four digits are saved.</small></label>}
       {fx&&!pair&&<>{action!=="abroad"&&<label>Currency<select className={field} value={currency} onChange={e=>setCurrency(e.target.value as Currency)}>{["USD","GBP","EUR"].map(c=><option key={c}>{c}</option>)}</select></label>}
         <p>1 {currency} = {money(rates[currency]*100)} · Spread {Number((rates.spread*100).toFixed(4))}%</p>
         <p>Available {money(currency==="USD"?s.usd:currency==="GBP"?s.gbp??0:s.eur??0,currency)}</p></>}
       {variableCurrency&&<label>Bill currency<select aria-label="Bill currency" className={field} value={invoiceCode} onChange={e=>{if(isWallet(e.target.value))setInvoiceCode(e.target.value);enter("");say("");}}>{walletCodes.map(c=><option key={c}>{c}</option>)}</select></label>}
       {catalogue&&!plan?null:fixed===undefined?<label>Amount ({service?billCurrency:code})<input className={field} inputMode="decimal" placeholder="0.00" value={amount} onChange={e=>enter(e.target.value)}/></label>:fixed>0&&!service?<strong>{money(fixed)}</strong>:null}
       {summary}
       {fx&&<strong>{action==="abroad"?"Recipient gets":"You receive"} {money(quoted,pair?destination:action==="sell"?"NGN":currency)}</strong>}
      </>}
      <button className={button} onClick={proceed}>Review {fx?action==="abroad"?"transfer":"conversion":action==="issue"?"card order":action==="fund"||action==="virtual"?"deposit":domestic?"transfer":label(action).toLowerCase()}</button>
     </>}
    {error&&<p role="alert" className="text-red-700">{error} <button className="underline" onClick={()=>window.location.reload()}>Refresh</button></p>}
  </section>}
  {path==="/marketplace"&&<Link className="underline" href="/esim">Manage eSIM</Link>}
  {path==="/education"&&<Link className="underline" href="/education?records=original">Education records</Link>}
  {path==="/agent"&&<Link className="underline" href="/agent?records=original">Agent reports</Link>}
  <Activity reference={list.length?undefined:reference} items={history.filter(r=>!card||routes["/cards"].includes(r.action))} short={list.length>0}/>
  {!list.length&&<Link className="text-center underline" href="/transactions?records=original">View existing account history</Link>}
 </div>;
 return business?<section className="mx-auto max-w-xl">{body}</section>:<main><PageHeader title={title} backHref={path.startsWith("/wallet")?"/wallet":"/home"}/>{body}</main>;
}
