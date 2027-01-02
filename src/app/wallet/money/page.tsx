"use client";
import {use as useRequestValue} from "react";
import { MoneyPreview } from "@/components/MoneyPreview";
import {useEffect,useState,useRef} from "react";
import {PageHeader} from "@/components/PageHeader";
import Link from "next/link";
import {parseNaira} from "@/lib/wallet/parseNaira";
import {ReceiveCard,QuoteCard,StageCard,RequestCard,CreditCard,money,time,stages,type Account,type Quote,type RequestInfo,type Receipt} from "@/components/MoneyCards";

type Data={enabled:boolean;ukSender:boolean;accounts:Account[];quotes:Quote[];requests:RequestInfo[];history:Receipt[];
 balances:{code:string;available:string;pending:string;held:string}[];
 recipients:{id:string;display_name:string;ending:string;destination:string}[]};
const field="min-h-12 w-full rounded-xl border border-indigo/20 bg-white px-4 py-3 text-indigo";
const button="min-h-12 w-full rounded-xl bg-indigo px-4 py-3 font-semibold text-white disabled:opacity-50";
const tabs=["Receive","Exchange","Send","Request","Activity"];
const accountOptions=["USD","GBP","EUR"];
const directory=[["044","0000000011","Ada Example","Access Bank"],["058","0000000022","Tobi Example","GTBank"]];
async function load():Promise<Data>{
 const r=await fetch("/api/money",{cache:"no-store"});
 if(!r.ok)throw Error("Sign in again to see your wallet.");
 return r.json();
}
async function call(body:Record<string,unknown>){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify({...body,pin:undefined})));
 const slot="money:"+Array.from(new Uint8Array(digest)).join("-");
 const key=sessionStorage.getItem(slot)??crypto.randomUUID();
 sessionStorage.setItem(slot,key);
 const res=await fetch("/api/money",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key},
   body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 const data=await res.json();
 if(res.status<500)sessionStorage.removeItem(slot);
 if(!res.ok)throw Error(data.error||"Check Activity before retrying.");
 return data;
}
export default function Money({searchParams: searchParamsPromise}:{searchParams: Promise<{tab?:string;currency?:string}>}){
  const searchParams = useRequestValue(searchParamsPromise);
 const initialTab=tabs.find(t=>t===searchParams.tab)??"Receive";
 const [data,setData]=useState<Data>(),[tab,setTab]=useState(initialTab),[code,setCode]=useState(accountOptions.find(c=>c===searchParams.currency)??(initialTab==="Send"?"GBP":"USD"));
 const [notice,say]=useState(""),[busy,setBusy]=useState(false),[pin,setPin]=useState(""),[value,setValue]=useState("500");
 const [payer,setPayer]=useState("self"),[purpose,setPurpose]=useState(""),[hours,setHours]=useState("24");
 const [target,setTarget]=useState(""),[edit,setEdit]=useState(""),[bank,setBank]=useState(0),[save,setSave]=useState(false);
 const [confirmedQuote,confirmQuote]=useState("");
 const [selection,select]=useState(""),[incoming,setIncoming]=useState<RequestInfo>(),[token,setToken]=useState("");
 const [now,setNow]=useState(Date.now);
 const lock=useRef(false);
 useEffect(()=>{
  const t=setInterval(()=>setNow(Date.now()),1000);
  const link=window.location.hash.slice(1);
  load().then(async d=>{
    setData(d);
    if(link&&d.enabled){setToken(link);setTab("Request");setIncoming(await call({action:"view",token:link}));}
  }).catch(e=>say(e.message));
  return ()=>clearInterval(t);
 },[]);
 async function task(fn:()=>Promise<void>){
  if(lock.current)return;
  lock.current=true;setBusy(true);say("");
  try{await fn();setData(await load());}
  catch(e){say(e instanceof Error&&e.name==="Error"?e.message:"Unconfirmed. Check Activity before trying again.");}
  finally{lock.current=false;setBusy(false);setPin("");}
 }
 function navigate(name:string){setTab(name);select("");setPin("");say("");setCode(name==="Send"?"GBP":"USD");setPayer("self");}
 const a=data?.accounts.find(x=>x.currency===code);
 const q=data?.quotes.find(x=>x.id===selection);
 const amountMinor=parseNaira(value);
 const available=(code:string)=>Number(data?.balances.find(x=>x.code===code)?.available??0);
 const chosen=directory[bank];
 const currencyField=<label>Currency<select className={field} value={code} onChange={e=>{setCode(e.target.value);setPayer("self");select("");}}>
  {[...accountOptions,...(tab==="Request"?["NGN"]:[])].map(c=><option key={c}>{c}</option>)}</select></label>;
 const amountField=<div><label>Amount in {code}<input className={field} inputMode="decimal" value={value} onChange={e=>setValue(e.target.value)}/></label>
 <div className="rv-links mt-2">{[25,50,100,250].map(n=><button type="button" key={n} className="rv-action" onClick={()=>setValue(String(n))}>{n}</button>)}</div></div>;
 const pinField=<label>Payment PIN<input className={field} autoComplete="off" type="password" inputMode="numeric" maxLength={4} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,""))}/></label>;
 const copy=async(text:string)=>{await navigator.clipboard.writeText(text);say("Copied.");};
 const openQuote=async()=>{
  const {id}=await call({action:"quote",from:code,amountMinor,...(tab==="Send"?{beneficiaryId:target,purpose:"family_support"}:{})});
  select(id);
 };
 return <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 pb-32 text-sm text-indigo">
  <PageHeader title="Send & convert" backHref="/wallet"/>
  <p className="rounded-xl bg-amber-50 p-3">{data?.enabled?"Simulation only. Use test details and test balances. No real money moves.":"Money transfers · Live service disabled. Explore the options or view past activity."}</p>
  <nav aria-label="International money" className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 raviion-card-shadow min-[440px]:grid-cols-5">{tabs.map(t=><button key={t} disabled={busy} aria-pressed={t===tab} className={"min-h-11 rounded-xl px-1 text-xs font-semibold "+(tab===t?"bg-indigo text-white":"bg-white")} onClick={()=>navigate(t)}>{t}</button>)}</nav>
  {notice&&<p role="status" className="rounded-xl bg-white p-4 font-semibold">{notice}</p>}
  {data&&<><div className="rounded-2xl bg-white px-4 py-2">
   {data.balances.filter(b=>b.code===code||b.code==="NGN").map(b=><div className="py-2" key={b.code}>
   <strong>{money(b.code,b.available)} available</strong><div className="text-xs">Pending {money(b.code,b.pending)} · Held {money(b.code,b.held)}</div></div>)}
  </div>
  {!data.enabled&&<MoneyPreview key={tab} tab={tab} recipients={data.recipients??[]}/>}
  {data.enabled&&<fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
   {tab==="Receive"&&<>
    {currencyField}
    <p>Test bank transfer · 5.00 to 5,000.00 {code} · Flat fee 4.00 {code} · Available after confirmation, usually within a minute.</p>
    <p>{code==="USD"?"Choose self, salary, freelance platform or client.":"Self-funding only. Third-party deposits are blocked."}</p>
    {a?Date.parse(a.receive_until)>now?<>
     <ReceiveCard a={a}/>
     <button className={field} onClick={()=>task(async()=>{
       const current=(await load()).accounts.find(x=>x.id===a.id);
       if(!current||Date.parse(current.receive_until)<=Date.now())throw Error("Details unavailable.");
       await copy(["Raviion simulation only",current.full_name,current.bank_name,current.account_number,current.routing_number,current.payer_class+" only",time(current.receive_until)].join("\n"));
     })}>Copy current test details</button>
     {amountField}
     <button className={button} disabled={!amountMinor||amountMinor<500} onClick={()=>task(async()=>{
       await call({action:"deposit",currency:code,payer:a.payer_class,amountMinor});navigate("Activity");
     })}>Simulate incoming transfer</button>
    </>:<p>Details expired. Contact support before sharing.</p>:<>
     <label>Who will pay?<select className={field} value={payer} onChange={e=>setPayer(e.target.value)}>
      {(code==="USD"?["self","salary","freelance","client"]:["self"]).map(x=><option key={x}>{x}</option>)}</select></label>
     <button className={button} onClick={()=>task(async()=>{await call({action:"issue",currency:code,payer});})}>Get test details</button>
    </>}
   </>}
   {tab==="Send"&&!data.ukSender&&<p>This test route requires an approved UK sender. Domestic transfers are unavailable.</p>}
   {(tab==="Exchange"||(tab==="Send"&&data.ukSender))&&(!q?<>
    {tab==="Exchange"?currencyField:<>
      <h2 className="text-lg font-bold">UK to Nigeria</h2>
      <p>Family support · GBP wallet · Maximum GBP 1,000. No Raviion account needed by the bank recipient.</p>
      <label>Recipient<select className={field} value={target} onChange={e=>{setTarget(e.target.value);setEdit("");}}>
       <option value="">New bank recipient</option>
       {data.recipients.map(r=><option key={r.id} value={r.id}>{r.display_name} •••• {r.ending}</option>)}
       {target&&!data.recipients.some(r=>r.id===target)&&<option value={target}>{chosen[2]} · one payment</option>}
      </select></label>
      {target?<button className={field} onClick={()=>{setEdit(target);setTarget("");}}>Change recipient and reconfirm</button>:<>
       <label>Verified test directory<select className={field} value={bank} onChange={e=>setBank(Number(e.target.value))}>
        {directory.map((d,i)=><option key={d[0]} value={i}>{d[3]} · {d[2]} · {d[1].slice(-4)}</option>)}</select></label>
       <label className="py-3"><input type="checkbox" checked={save} onChange={e=>setSave(e.target.checked)}/> Save this recipient for later</label>
       <button className={field} onClick={()=>task(async()=>{
         const r=await call({action:"beneficiary",bankCode:chosen[0],name:chosen[2],accountNumber:chosen[1],save,replace:edit||undefined});
         setTarget(r.id);setEdit("");
       })}>Confirm {chosen[2]}</button>
      </>}
    </>}
    {amountField}
    <button className={button} disabled={!amountMinor||(tab==="Send"&&!target)} onClick={()=>task(openQuote)}>Get a fresh quote</button>
   </>:<>
    <QuoteCard q={q}/>
    <p>Wallet before and after confirmation</p>
    <p>{money(q.source,available(q.source))} → {money(q.source,available(q.source)-Number(q.gross))}</p>
    {!q.recipient&&<p>{money("NGN",available("NGN"))} → {money("NGN",available("NGN")+Number(q.net))}</p>}
    {available(q.source)<Number(q.gross)&&<p>Insufficient available balance. Fund your wallet first.</p>}
    {Date.parse(q.expires_at)>now&&q.state==="quoted"?<>
      <p>Valid for {Math.ceil((Date.parse(q.expires_at)-now)/1000)} seconds</p>
      <label><input type="checkbox" checked={confirmedQuote===q.id} onChange={e=>confirmQuote(e.target.checked?q.id:"")}/> Debit {money(q.source,q.gross)} from my {q.source} wallet</label>
      {pinField}
      <button className={button} disabled={confirmedQuote!==q.id||pin.length!==4||available(q.source)<Number(q.gross)} onClick={()=>task(async()=>{
       await call({action:"accept",quoteId:q.id,pin});navigate("Activity");
      })}>Confirm {q.recipient?"transfer":"conversion"}</button>
    </>:<p>Quote expired or already used. Get a fresh quote before confirming.</p>}
    <button className={field} onClick={()=>{select("");setPin("");}}>Change details or refresh quote</button>
   </>)}
   {tab==="Request"&&(incoming?<>
    <RequestCard r={incoming}/><p>Use a simulated external checkout. Your wallet will not be charged.</p>{pinField}
    <button className={button} disabled={pin.length!==4} onClick={()=>task(async()=>{
     await call({action:"pay",token,payee:incoming.payee,currency:incoming.currency,amountMinor:Number(incoming.amount),pin});
     setIncoming(undefined);say("Test payment submitted. The recipient can check their activity.");
    })}>Confirm test payment</button>
    <button className={field} onClick={()=>task(async()=>{await call({action:"decline",token});setIncoming(undefined);say("Request declined.");})}>Decline request</button>
   </>:<>
    {currencyField}{amountField}
    <label>Purpose<input className={field} value={purpose} maxLength={80} onChange={e=>setPurpose(e.target.value)}/></label>
    <label>Expires in<select className={field} value={hours} onChange={e=>setHours(e.target.value)}><option value="1">1 hour</option><option value="24">24 hours</option><option value="168">7 days</option></select></label>
    <button className={button} disabled={!purpose.trim()||!amountMinor} onClick={()=>task(async()=>{
      await call({action:"request",purpose,amountMinor,currency:code,hours});setPurpose("");say("Request created. Share the link with the intended payer only.");
    })}>Create payment request</button>
    {data.requests.map(r=><div className="grid gap-2" key={r.id}><RequestCard r={r}/>
     {r.token&&Date.parse(r.expires_at)>now&&<>
      <button className={field} onClick={()=>task(async()=>{await call({action:"view",token:r.token});await copy(location.origin+"/wallet/money#"+r.token);})}>Copy private link</button>
      <button className={field} onClick={()=>task(async()=>{await call({action:"revoke",id:r.id});})}>Revoke link</button></>}
     {r.txn&&<Link href={"/wallet/receipt/"+r.txn}>View receipt</Link>}</div>)}
   </>)}
  </fieldset>}
  {(tab==="Activity"||!data.enabled)&&<>
   <a className={field} href="/api/money?statement=1">Transfer activity · CSV</a>
   <button className={field} onClick={()=>task(async()=>{})}>Refresh records</button>
   {data.quotes.filter(x=>x.events?.length).map(x=><article key={x.id} className="grid min-w-0 gap-2">
    <StageCard q={x}/><span className="break-all">{x.id}</span>
    {x.events?.map(e=><p key={e.stage}>{stages[e.stage]} · {time(e.at)}</p>)}
    {data.enabled&&(x.state==="reserved"||x.state==="sent"||(x.state==="converted"&&x.recipient))&&
     <button disabled={busy} className={button} onClick={()=>task(async()=>{await call({action:"check",id:x.id});})}>Check original payment</button>}
    <button className={field} onClick={()=>task(()=>copy(["Raviion test receipt",x.id,stages[x.state],money(x.source,x.gross),"Fee "+money(x.source,x.fee),money("NGN",x.net),x.ending?"Bank •••• "+x.ending:"Own wallet"].join("\n")))}>Copy masked receipt</button>
   </article>)}
   {data.history.map(r=><CreditCard key={r.id} r={r}/>)}
   {!data.history.length&&!data.quotes.some(x=>x.events?.length)&&<p>No payments yet.</p>}
  </>}
  </>}
  <Link href="/support" className="py-3 underline">Wallet support</Link>
 </main>;
}
