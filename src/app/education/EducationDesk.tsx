"use client";
import {useEffect,useState,useRef} from "react";
import {Estimate,Progress,Quote,ReturnView,School,Sponsor,cash,type Share} from "@/components/EducationViews";
import {invoice,monthlyPayment,purposes,schools} from "@/vendors/education/directory";
type RequestView={id:string;school:string;amount:string;state:string;expires:string;reminders:boolean;family:boolean;reminded:string|null;request_id:string;valid_until:string;exact_ngn:string;refund_id:string;fx_ngn:string|null;returned:string};
type Bill={id:string;school:string;reference:string;purpose:string;total:string;shares:(Share&{id:string;revoked:boolean;self:boolean;refund:boolean;expires:string})[]};
type Data={agents:{company:string;obligation:string;legal_name:string;state:string;reference:string}[];items:Bill[];incoming:RequestView[];consent:boolean;canRefer:boolean;referred:boolean;enabled:boolean;directory:typeof schools};
const input="mt-1 mb-3 min-h-12 w-full min-w-0 rounded-xl border border-indigo/20 bg-white p-3 text-base";
const btn="min-h-12 rounded-xl bg-indigo px-4 py-3 font-semibold text-white disabled:opacity-40";
const light="min-h-12 rounded-xl bg-emerald-50 px-4 py-3 font-semibold text-emerald-900 disabled:opacity-40";
const box="grid min-w-0 grid-cols-1 gap-3 rounded-2xl bg-white p-4 raviion-card-shadow sm:p-5";
const api="/api/education";
const tabs=["Schools","My fees","Requests","Study costs"];
export function EducationDesk(){
 const [data,setData]=useState<Data>(),[tab,select]=useState(0),[message,say]=useState("Loading education…");
 const [guest,setGuest]=useState<{payee:string;amount:string;expires:string;state:string}>();
 const [busy,setBusy]=useState(false),[link,setLink]=useState(""),[schoolId,setSchool]=useState("north"),[purpose,setPurpose]=useState("Tuition");
 const [principal,setPrincipal]=useState(3000),[rate,setRate]=useState(12),[term,setTerm]=useState(12);
 const [living,setLiving]=useState(800),[fees,setFees]=useState(5000);
 const submitting=useRef(false);
 const retry=useRef<{body:string;key:string}>();
 async function refresh(){
  const r=await fetch(api,{cache:"no-store"});
  if(!r.ok){setData(undefined);throw Error(r.status===401?"Sign in with the invited account to continue.":"Education unavailable. Try again later.");}
  setData(await r.json());
 }
 useEffect(()=>{
  let current=true;

  async function load(){
   const token=location.hash.slice(1);
   if(token){
    const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"preview",token})});
    if(!current||location.hash.slice(1)!==token||document.hidden)return;
    if(!r.ok){setGuest(undefined);setData(undefined);say("This invitation is unavailable or has expired.");return;}
    setGuest(await r.json());select(2);
   }
   await refresh();say("");
  }
  const start=()=>load().catch(e=>{setGuest(undefined);say(e.message);});
  start();
  const hide=()=>{setGuest(undefined);setData(undefined);setLink("");};
  const visibility=()=>document.hidden?hide():start();
  document.addEventListener("visibilitychange",visibility);
  const changed=()=>{hide();start();};
  window.addEventListener("hashchange",changed);
  const timer=window.setInterval(()=>{if(location.hash&&!document.hidden)start();},30000);
  return ()=>{current=false;clearInterval(timer);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("hashchange",changed);};
 },[]);
 async function act(action:string,id="",fields:Record<string,unknown>={}){
  if(submitting.current)return;
  submitting.current=true;setBusy(true);setLink("");say("Checking request…");
  try{
   const body=JSON.stringify({action,id,...fields});
   if(retry.current?.body!==body)retry.current={body,key:crypto.randomUUID()};
   const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":retry.current.key},body,signal:AbortSignal.timeout(18000)});
   const result=await r.json();
   if(r.status<500)retry.current=undefined;
   if(!r.ok)throw Error(result.error||"Check your request");
   if(result.token)setLink(location.origin+"/education#"+result.token);
   if(action==="create")select(1);
   if(action==="invite"&&fields.self)select(2);
   setGuest(undefined);history.replaceState(null,"",location.pathname);
   await refresh();say(result.replay&&action==="invite"?"Invitation already saved. Revoke it before creating a replacement link.":action==="refund"?"Institution review pending.":"Saved. No money moved.");
  }catch(e){say(e instanceof Error?e.message:"Refresh before trying again.");await refresh().catch(()=>undefined);}
  finally{submitting.current=false;setBusy(false);}
 }
 const school=data?.directory.find(s=>s.id===schoolId);
 const bill=invoice(purpose);
 const monthly=monthlyPayment(principal,rate,term);
 return <main className="mx-auto grid max-w-xl grid-cols-1 gap-4 px-4 pb-32 pt-4 text-sm text-indigo">
  <p className="rounded-xl bg-amber-50 p-3">Education lab · Sample schools and rates only. Do not send money or enter real student information.</p>
  {guest&&<Sponsor {...guest}/>}
  <p role="status" className="empty:hidden" aria-live="polite">{message}</p>
  {!data?<><a className={light} href="/login">Sign in</a><button className={btn} onClick={()=>location.reload()}>Refresh</button></>:<>
  <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 raviion-card-shadow min-[440px]:grid-cols-4">{tabs.map((t,i)=><button key={t} aria-pressed={tab===i} className={`min-h-11 rounded-xl px-1 text-xs font-semibold ${tab===i?"bg-indigo text-white":"text-indigo/70"}`} onClick={()=>{select(i);setLink("");}}>{t}</button>)}</div>
  {!data.enabled&&<p>New payments paused. History, revocation and refund requests remain available.</p>}
  {link&&<label className={box}>Private invitation · Copy now and share only with the intended test account. Expires in seven days.
  <input aria-label="Private invitation" className={input} readOnly value={link} onFocus={e=>e.target.select()}/></label>}
  <fieldset disabled={busy} className="grid min-w-0 grid-cols-1 gap-4">
  {tab===0&&school&&<>
   <div className={box}><h2 className="text-base font-bold">School details</h2><label>Destination<select className={input}><option>United Kingdom</option></select></label>
   <label>Institution<select className={input} value={schoolId} onChange={e=>setSchool(e.target.value)}>{data.directory.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
   <label>Purpose<select className={input} value={purpose} onChange={e=>setPurpose(e.target.value)}>{purposes.map(p=><option key={p}>{p}</option>)}</select></label></div>
   <School {...school}/>
   {school.links.length?<form className={box} key={school.id+purpose} onSubmit={e=>{e.preventDefault();act("create","",{school:school.id,purpose,reference:new FormData(e.currentTarget).get("reference"),currency:school.currency,total:bill.total});}}>
    <p>Reviewed by {school.reviewer} · {school.reviewed}</p>
    <p className="break-all">Sample source · {school.source}<br/>Official links are disabled until verified.</p>
    <p className="break-all">{school.links.find(l=>l.purpose===purpose)?.url}</p>
    <strong>{purpose} · {cash(bill.total)}</strong>
    <label>Enter sample reference {bill.reference}<input className={input} name="reference" required autoComplete="off"/></label>
    <button className={btn} disabled={!data.enabled}>Check and save invoice</button></form>:<p>Expired instructions. Contact the school for updated guidance.</p>}
  </>}
  {tab===1&&<>{data.agents.map(a=><section className={box} key={a.company+a.obligation}>
    <strong>{a.legal_name} · {a.reference}</strong><p>Share only whether a school allocation exists for this invoice.</p>
    {a.state==="requested"&&<button className={btn} onClick={()=>act("agentAllow",a.obligation,{company:a.company})}>Allow status access</button>}
    <button className={light} onClick={()=>act("agentRevoke",a.obligation,{company:a.company})}>Revoke access</button></section>)}{!data.items.length&&<button className={light} onClick={()=>select(0)}>Choose your first school</button>}
   {data.items.map(o=>{
    const s=data.directory.find(d=>d.id===o.school)!;
    const remaining=Number(o.total)-o.shares.reduce((n,x)=>n+(x.reserved?Number(x.amount):0),0);
    return <section className={box} key={o.id}><strong>{s.name} · {o.reference}</strong><small className="break-all">Invoice ID · {o.id}</small>
    <Progress total={o.total} shares={o.shares} purpose={o.purpose}/>
    {o.shares.map((x,i)=><div className="grid gap-2 border-t py-2" key={x.id}>
    <p>{x.self?"Your payment":"Request "+(i+1)} · {cash(x.amount)} · {x.state} {x.revoked?" · Link revoked":!x.reserved&&["invited","pledged"].includes(x.state)?" · Expired":""}</p>
    {x.refund&&<p>Return requested · {cash(x.returned)} confirmed</p>}
    {!x.revoked&&x.reserved&&<button className={light} onClick={()=>act("revoke",x.id)}>Revoke invitation{!["invited","pledged"].includes(x.state)?" · Payment stays on record":""}</button>}</div>)}
    {remaining>0&&data.enabled&&s.links.length>0&&<form key={remaining} className="grid gap-2" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);act("invite",o.id,{email:f.get("email"),amount:Math.round(Number(f.get("amount"))*100),family:f.has("family")});}}>
     <strong>{cash(remaining)} available to assign</strong>
     <label>Sponsor’s test account email<input name="email" type="email" className={input} required/></label>
     <label>Share in GBP<input name="amount" className={input} type="number" min="0.01" step="0.01" max={remaining/100} readOnly={!s.split} defaultValue={remaining/100} required/></label>
     <label className="py-3"><input type="checkbox" name="family"/> Request family support for this invoice</label>
     <button className={btn}>Create private invitation</button>
     <button type="button" className={light} onClick={()=>act("invite",o.id,{self:true,amount:remaining})}>Assign the balance to me</button></form>}
    </section>;
   })}</>}
  {tab===2&&<>{!data.incoming.length&&<p>No active requests or past payments for this account.</p>}
   {data.incoming.map(x=>{
    const s=data.directory.find(d=>d.id===x.school)!;
    const early=["invited","pledged"].includes(x.state);
    const valid=x.request_id&&Date.parse(x.valid_until)>Date.now();
    return <section key={x.id} className={box}>
     {x.family&&<strong>Family support</strong>}
     {early?<Sponsor payee={s.name} {...x}/>:<strong>{s.name} · {cash(x.amount)} · {x.state}</strong>}
     {early&&<>
      {x.reminded&&<p>Last reminder · {x.reminded.slice(0,10)}</p>}
      {data.enabled&&s.links.length>0&&(x.state==="invited"?<button className={btn} onClick={()=>act("pledge",x.id)}>Pledge {cash(x.amount)}</button>:valid?<><Quote amount={x.amount} ngn={x.exact_ngn} until={x.valid_until}/>
       <button className={btn} onClick={()=>act("initiate",x.id,{request:x.request_id,currency:"NGN",ngn:Number(x.exact_ngn),method:s.method})}>Simulate external checkout</button></>:<button className={btn} onClick={()=>act("quote",x.id,{method:s.method})}>{x.request_id?"Expired · Get new instructions":"Review exact NGN amount"}</button>)}
      <button className={light} onClick={()=>act(x.reminders?"cancel":"remind",x.id)}>{x.reminders?"Cancel reminders":"Remind me daily · No automatic debit"}</button>
      <button className={light} onClick={()=>act("decline",x.id)}>Decline request</button>
      <button className={light} onClick={()=>act("block",x.id)}>Block future requests from this student</button></>}
     {x.request_id&&<p className="break-all">Request · {x.request_id}</p>}
     {x.state==="initiated"&&<p>External payment, confirmation pending. Check this request before paying again.</p>}
     {x.state==="received"&&<p>Provider received payment. Awaiting delivery to the school.</p>}
     {x.state==="delivered"&&<p>Delivered. Awaiting allocation to the student record.</p>}
     {x.refund_id?<><ReturnView amount={x.amount} returned={x.returned} fx={x.fx_ngn}/><p className="break-all">Refund · {x.refund_id}</p></>:["delivered","allocated"].includes(x.state)&&<button className={light} onClick={()=>act("refund",x.id)}>Request institution refund review</button>}
    </section>;
   })}</>}
  {tab===3&&<>
   <div className={box}><strong>Annual study budget · GBP</strong>
   <label>Annual fees<input className={input} type="number" min="0" value={fees} onChange={e=>setFees(+e.target.value)}/></label>
   <label>Monthly living costs<input className={input} type="number" min="0" value={living} onChange={e=>setLiving(+e.target.value)}/></label>
   <strong>{fees>=0&&living>=0?cash(Math.round((fees+12*living)*100)):"Enter positive costs"}</strong></div>
   <div className={box}><strong>Loan estimate</strong>
    <label>Amount in GBP<input className={input} type="number" value={principal} onChange={e=>setPrincipal(+e.target.value)}/></label>
    <label>Annual interest (%)<input className={input} type="number" step="0.1" value={rate} onChange={e=>setRate(+e.target.value)}/></label>
    <label>Months<input type="number" className={input} value={term} onChange={e=>setTerm(+e.target.value)}/></label>
    {monthly!==null?<Estimate monthly={monthly} months={term} rate={rate}/>:<p>Check amount, annual rate (0–100%) and term (1–360 months).</p>}
    <p>A lender may ask for enrolment, residency and affordability evidence. No referral partner is approved. No details will be sent.</p>
    {data.referred&&<p>Test referral recorded locally. No details shared.</p>}
    {data.canRefer&&data.consent&&!data.referred&&<button className={btn} onClick={()=>act("refer")}>Simulate lender handoff</button>}
    <button className={light} onClick={()=>act(data.consent?"withdraw":"consent","",{agreed:!data.consent})}>{data.consent?"Withdraw referral consent":"Record consent for a test referral"}</button>
   </div></>}
  </fieldset>
  <button className={light} onClick={()=>{setGuest(undefined);return refresh().then(()=>say("Updated")).catch(e=>say(e.message));}}>Refresh status</button>
  <a className={light} href="/support">Get help with a request</a>
  </>}
 </main>;
}
