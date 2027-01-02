import {walletRecord} from "./statements.server";
import {paymentQuote,payable,invoiceCurrencyAllowed,type Payment} from "./servicePayment";
import {destinationCurrency} from "./countries";
import {cost,findProduct} from "./products";
import {consumerCheckoutAllowed} from "@/lib/security/programmes";
import {getFxRateConfig} from "@/lib/fx";
import {rates as transferRates} from "@/lib/money/transfers";
import {findBank} from "@/lib/payout/banks";
import {exchange,isWallet,walletQuote,walletKey,type WalletCode,type Rates,type Currency} from "./exchange";
export async function currentRates():Promise<Rates>{
 const cfg=await getFxRateConfig();
 return {USD:cfg.ngnPerUsd,GBP:transferRates.GBP,EUR:transferRates.EUR,spread:cfg.usdNgnSpreadPct};
}
import {provisionMockAccount,runMock,RouteUnavailable} from "./partners.server";
import type {TestMethod} from "@/lib/payments/development";
import {randomUUID} from "node:crypto";
import {query,withTransaction} from "@/lib/db";
import {choices,actions,groups,options,price,ready,type Action,type Area,type Desk,type Snapshot,type Receipt} from "./catalog";

export class DemoError extends Error {}
function check(ok:unknown,message:string):asserts ok {
  if(!ok)throw new DemoError(message);
}

function initial():Snapshot {
  return {balance:24865000,usd:0,card:"none",limit:5000000,spent:0,esim:"none",expires:0,
    commission:0,sales:0,schedule:0,request:0,payer:"",invoice:0,customer:"",lastCustomer:"",refundable:0};
}
function areaOf(value:unknown):Area {
  check(typeof value==="string"&&Object.hasOwn(groups,value),"Choose a demo account.");
  check(value==="business" || consumerCheckoutAllowed(),"Test payments unavailable.");
  return value as Area;
}
type Command={payment?:Payment;recipientCountry?:string;planId?:string;depositCode?:WalletCode;source?:WalletCode;destination?:WalletCode;selection?:string;bank?:string;ending?:string;currency?:Currency;quoted?:number;rates?:Rates;method?:TestMethod;scenario?:string;action:Action;amount:number;option:number;revision:number};
function validate(area:Area,input:unknown):Command {
  check(input&&typeof input==="object","Check the details.");
  const {action,amount,option,revision}=input as Command;
  const allowed:Action[]=groups[area];
  check(allowed.includes(action)||action==="reset","Choose an available action.");
  check(Number.isSafeInteger(option)&&option>=0&&option<(options[action]?.length??1),"Choose an example.");
  check(Number.isSafeInteger(amount)&&amount>=0&&amount<=100000000,"Enter up to ₦1,000,000.");
  check(Number.isSafeInteger(revision)&&revision>=0,"Refresh the demo.");
  const {method,scenario,currency,bank,ending,quoted}=input as Command;
  const meta:Partial<Command>={};
  const {source,destination,depositCode}=input as Command;
  if(depositCode!==undefined){
    check(area==="personal"&&isWallet(depositCode)&&
      ((action==="virtual"&&method==="transfer")||(action==="fund"&&(method==="card"||method==="transfer"))),
      "Check your funding wallet.");
    meta.depositCode=depositCode;
  }
  if(source!==undefined||destination!==undefined){
    check(area==="personal"&&(action==="convert"||action==="abroad")&&method==="wallet","Choose a personal wallet payment.");
    check(isWallet(source)&&isWallet(destination)&&source!==destination,"Choose different wallets.");
    check(quoted!==undefined&&currency===undefined,"Review the current price.");
    check(action!=="abroad"||!!ending,"Check the destination account.");
    meta.source=source;meta.destination=destination;
  }
  const {payment}=input as Command;
  if(payment!==undefined){
    check(area==="personal"&&payable.includes(action)&&payment&&typeof payment==="object"&&
      method===(action==="spend"?"card":"wallet")&&!source&&!destination&&!depositCode&&currency===undefined&&quoted===undefined,
      "Choose a valid service payment.");
    const {payFrom,billCurrency,debit}=payment;
    check(isWallet(payFrom)&&isWallet(billCurrency)&&Number.isSafeInteger(debit)&&debit>0,"Check the payment wallet.");
    meta.payment={payFrom,billCurrency,debit};
  }
  const {recipientCountry}=input as Command;
  if(recipientCountry!==undefined){
    check(action==="abroad"&&typeof recipientCountry==="string"&&!!destinationCurrency(recipientCountry)&&destinationCurrency(recipientCountry)===(destination??currency),"Check the destination country.");
    meta.recipientCountry=recipientCountry;
  }
  const {planId}=input as Command;
  if(planId!==undefined){
    check(area==="personal"&&typeof planId==="string"&&findProduct(action,planId)&&!(input as Command).selection,"Choose a listed plan.");
    meta.planId=planId;
  }
  const selection=(input as Command).selection;
  if(selection!==undefined){
    check(!source&&typeof selection==="string"&&choices[action]?.includes(selection),"Choose a listed provider.");
    meta.selection=selection;
  }
  if(currency!==undefined){
    check(currency==="USD"||currency==="GBP"||currency==="EUR","Choose a currency.");
    meta.currency=currency;
  }
  if(quoted!==undefined){
    check(Number.isSafeInteger(quoted)&&quoted>0,"Check your quote.");
    meta.quoted=quoted;
  }
  if(bank!==undefined){
    check(typeof bank==="string"&&!!findBank(bank),"Choose a bank.");
    meta.bank=bank;
  }
  if(ending!==undefined){
    check(typeof ending==="string"&&/^\d{4}$/.test(ending),"Check the destination.");
    meta.ending=ending;
  }
  if(method===undefined)return {...meta,action,amount,option,revision};
  check(method==="wallet"||method==="transfer"||method==="card","Unknown payment method.");
  check(method==="card"?scenario==="approve"||scenario==="decline":method==="transfer"?
    scenario==="pending"||scenario==="receive"||scenario==="reject":scenario==="approve","Choose a test outcome.");
  return {...meta,action,amount,option,revision,method,scenario};
}
const week=7*86400000;
export function apply(s:Snapshot,cmd:Command,now:number){
  const {action:a,amount:n,option}=cmd;
  check(ready(a,s,now)||(a==="esim"&&cmd.planId&&(s.esim!=="ready"||s.expires<=now)),"This action is no longer available. Refresh the demo.");
  const plan=a==="renew"?findProduct("esim",s.esimPlan):findProduct(a,cmd.planId);
  check(!(cmd.planId||(a==="renew"&&s.esimPlan))||plan,"Select a current plan.");
  const required=(cmd.payment?plan?.minor:cost(plan,cmd.rates))??price(a,s);
  const payment=cmd.payment;
  if(payment){
    const {billCurrency,payFrom,debit}=payment;
    const expected=plan?.minor?plan.currency:invoiceCurrencyAllowed(a)?billCurrency:"NGN";
    check(billCurrency===expected&&cmd.rates,"Check the billing currency.");
    check(paymentQuote(n,payFrom,billCurrency,cmd.rates)?.debit===debit,"The price changed. Refresh and review the payment.");
    if(a==="run")check(payFrom===(s.scheduleWallet??"NGN"),"Use the scheduled wallet.");
  }else if(a==="run")check(!s.scheduleWallet,"Review the scheduled payment.");
  const duration=plan?.days?plan.days*86400000:week;
  check(required===undefined?n>0:n===required,"Check the amount and try again.");
  let delta=0;
  let detail=options[a]?.[option]??actions[a];
  const next={...s};
  switch(a){
    case "reset":return {next:initial(),delta:initial().balance-s.balance,detail:"Test balance reset"};
    case "agentFund":case "virtual":case "businessFund":case "fund":{
      if(!cmd.depositCode||cmd.depositCode==="NGN")delta=n;
      else{
        const key=walletKey[cmd.depositCode],after=(s[key]??0)+n;
        check(Number.isSafeInteger(after)&&after<=1000000000,"Wallet limit exceeded.");
        next[key]=after;
        detail="Deposit to "+cmd.depositCode+" wallet";
      }
      break;
    }
    case "request":next.request=n;next.payer=detail;break;
    case "collect":delta=n;detail=s.payer;next.request=0;next.payer="";break;
    case "save":delta=-n;next.savings=(s.savings??0)+n;break;
    case "release":check((s.savings??0)>=n,"Not enough savings.");next.savings=(s.savings??0)-n;delta=n;break;
    case "convert":case "sell":case "abroad":{
      const currency=cmd.currency??"USD",key=currency==="USD"?"usd":currency==="GBP"?"gbp":"eur";
      check(cmd.rates,"Request a new quote.");
      if(cmd.source&&cmd.destination){
        const payout=walletQuote(n,cmd.rates,cmd.source,cmd.destination);
        check(payout>0&&payout===cmd.quoted,"The quote changed. Review the latest price.");
        const from=walletKey[cmd.source],to=walletKey[cmd.destination];
        check((s[from]??0)>=n,"Insufficient "+cmd.source+" balance.");
        if(from==="balance")delta=-n;
        else next[from]=(s[from]??0)-n;
        if(a==="convert"){
          if(to==="balance")delta=payout;
          else {
            const after=(s[to]??0)+payout;
            check(Number.isSafeInteger(after)&&after<=1000000000,"Wallet limit exceeded.");
            next[to]=after;
          }
        }
        detail=(a==="convert"?"Received ":"Sent ")+cmd.destination+" "+(payout/100).toFixed(2);
        break;
      }
      const received=exchange(n,cmd.rates,currency,a==="sell");
      check(received>0&&(!cmd.quoted||received===cmd.quoted),"The quote changed. Refresh the rate and review again.");
      if(a==="sell"){
        check((s[key]??0)>=n,"Not enough "+currency+".");
        next[key]=(s[key]??0)-n;delta=received;
        detail="Received NGN "+(received/100).toFixed(2);
      }else{
        delta=-n;
        if(a==="convert")next[key]=(s[key]??0)+received;
        detail=(a==="convert"?"Received ":"Sent ")+currency+" "+(received/100).toFixed(2);
      }
      break;
    }
    case "issue":case "unfreeze":next.card="active";break;
    case "freeze":next.card="frozen";break;
    case "limit":check(n>=s.spent,"The limit cannot be lower than what you’ve spent.");next.limit=n;break;
    case "spend":check(s.spent+n<=s.limit,"This payment exceeds your test card limit.");next.spent+=n;delta=-n;break;
    case "esim":
      if(s.esim==="installed"&&s.expires>now){
        next.installedPlans=[{id:s.esimPlan,expires:s.expires},...(s.installedPlans??[]).filter(p=>p.expires>now)];
      }
      next.esim="ready";next.esimPlan=plan?.id;next.expires=now+duration;delta=-n;break;
    case "install":next.esim="installed";break;
    case "renew":next.expires=Math.max(now,s.expires)+duration;delta=-n;break;
    case "schedule":next.schedule=n;next.scheduleWallet=payment?.payFrom;break;
    case "cancel":next.schedule=0;delete next.scheduleWallet;break;
    case "sale":{
      const fee=Math.floor(n/50);
      check(fee>0,"Enter at least ₦1.");
      next.sales+=n;next.commission+=fee;delta=-n;
      detail+=" · 2% commission";break;
    }
    case "commission":delta=n;next.commission=0;break;
    case "invoice":next.invoice=n;next.customer=detail;break;
    case "paid":delta=n;detail=s.customer;next.lastCustomer=detail;next.customer="";next.refundable=n;next.invoice=0;break;
    case "refund":delta=-n;detail=s.lastCustomer;next.refundable=0;next.lastCustomer="";break;
    case "payroll":check(n>=2,"Enter at least two kobo.");delta=-n;
      detail="Ada ₦"+(Math.ceil(n/2)/100).toFixed(2)+" · Tobi ₦"+(Math.floor(n/2)/100).toFixed(2);break;
    case "businessTransfer":case "businessCard":case "registration":case "subscription":case "distribution":
    case "campaign":case "travel":case "commerce":case "market":case "fees":case "squad":
    case "send":case "withdraw":case "run":case "airtime":case "data":case "electricity":case "cable":
    case "betting":case "exam":case "gift":case "router":case "international":case "roaming":case "tuition":
    case "call":case "vendor":delta=-n;break;
    default:throw new DemoError("Choose an available action.");
  }
  if(cmd.recipientCountry)detail=cmd.recipientCountry+" · "+detail;
  if(plan)detail=plan.country+" · "+plan.label;
  if(cmd.selection)detail=cmd.selection+" · "+detail;
  if(cmd.ending){
    if(cmd.bank&&["send","withdraw"].includes(a)){
      const bank=findBank(cmd.bank)!;
      detail=bank.name;
      next.banks=[{code:bank.code,ending:cmd.ending},...(s.banks??[]).filter(b=>b.code!==bank.code||b.ending!==cmd.ending)].slice(0,50);
    }
    detail+=" · •••• "+cmd.ending;
  }
  if(payment&&a!=="schedule"){
    check(delta===-n,"Unexpected service debit.");
    const key=walletKey[payment.payFrom],available=s[key]??0;
    check(available>=payment.debit,"Insufficient "+payment.payFrom+" balance.");
    if(key==="balance")delta=-payment.debit;
    else {next[key]=available-payment.debit;delta=0;}
  }
  next.balance+=delta;
  check(next.balance>=0,"Your test account balance is too low.");
  check(Number.isSafeInteger(next.balance)&&next.balance<=1000000000,"The test balance limit is ₦10,000,000.");
  return {next,delta,detail};
}
const read=`SELECT revision,snapshot-'accountActivations' AS state,COALESCE((SELECT jsonb_agg(x.receipt ORDER BY x.revision DESC)
  FROM (SELECT revision,receipt FROM raviion_demo.activity WHERE owner_id=$1 AND area=$2 ORDER BY revision DESC LIMIT 50) x),'[]'::jsonb) AS history
  FROM raviion_demo.sessions WHERE owner_id=$1 AND area=$2`;
export async function desk(owner:string,value:unknown):Promise<Desk>{
  const area=areaOf(value);
  return (await query<Desk>(read,[owner,area])).rows[0]??{revision:0,state:initial(),history:[]};
}
export async function perform(owner:string,value:unknown,requestId:string,input:unknown){
  const area=areaOf(value),command=validate(area,input);
  check(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId),"Check the reference.");
  if(command.payment||command.planId||["renew","convert","sell","abroad"].includes(command.action))command.rates=await currentRates();
  return withTransaction(async db=>{
    const ids=[owner,area];
    await db.query("INSERT INTO raviion_demo.sessions(owner_id,area,snapshot) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",[...ids,initial()]);
    const {rows:[session]}=await db.query("SELECT revision,snapshot FROM raviion_demo.sessions WHERE owner_id=$1 AND area=$2 FOR UPDATE",ids);
    const {rows:[prior]}=await db.query("SELECT (command-'rates'-'routing'-'walletRecord')=($4::jsonb-'rates') AS same,receipt FROM raviion_demo.activity WHERE owner_id=$1 AND area=$2 AND request_id=$3",[...ids,requestId,command]);
    if(prior){
      check(prior.same,"This reference has already been used.");
      return prior.receipt as Receipt;
    }
    check(session.revision===command.revision,"Your test account has changed. Refresh and check the latest activity.");
    const now=Date.now();
    // Only the private command carries routing data. Pending deposits keep
    // their original provider and reference even after configuration changes.
    const previous=session.snapshot.pending?(await db.query(
      "SELECT command->'routing' AS routing FROM raviion_demo.activity WHERE owner_id=$1 AND area=$2 AND revision=$3",
      [...ids,session.revision])).rows[0]?.routing:undefined;
    const {next,delta,detail,status,trace}=simulate(session.snapshot,command,now,owner+"/"+area+"/"+requestId,previous);
    const receipt:Receipt={currency:command.depositCode??command.source??(command.action==="sell"?command.currency:"NGN"),method:command.method,status,action:command.action,amount:command.amount,detail,delta,balance:next.balance,
      ref:"DEMO-"+randomUUID().slice(0,8).toUpperCase(),at:new Date(now).toISOString()};
    if(command.payment&&status==="confirmed"&&command.action!=="schedule"){
      const {payFrom,billCurrency,debit}=command.payment;
      receipt.billAmount=command.amount;
      receipt.billCurrency=billCurrency;
      receipt.amount=debit;
      receipt.currency=payFrom;
      receipt.sourceAfter=next[walletKey[payFrom]];
      receipt.rate=paymentQuote(command.amount,payFrom,billCurrency,command.rates!)?.rate;
    }
    if(command.depositCode&&status==="confirmed")receipt.creditedAfter=next[walletKey[command.depositCode]]??0;
    if(command.source&&command.destination&&status==="confirmed"){
      receipt.sourceAfter=next[walletKey[command.source]]??0;
      receipt.destination=command.destination;
      receipt.received=command.quoted;
    }
    await db.query("UPDATE raviion_demo.sessions SET revision=revision+1,snapshot=$3 WHERE owner_id=$1 AND area=$2",[...ids,next]);
    await db.query("INSERT INTO raviion_demo.activity(owner_id,area,revision,request_id,command,receipt) VALUES ($1,$2,$3,$4,$5,$6)",[...ids,command.revision+1,requestId,{...command,routing:trace,...(area==="personal"?{walletRecord:walletRecord(session.snapshot,next)}:{})},receipt]);
    if(area!=="personal")await db.query("DELETE FROM raviion_demo.activity WHERE owner_id=$1 AND area=$2 AND revision<=$3",[...ids,command.revision-49]);
    return receipt;
  });
}

// Only the isolated snapshot changes. A pending transfer locks its exact terms
// until the tester accepts or rejects it against the current revision.
export function simulate(state:Snapshot,command:Command,now:number,key=randomUUID().toString(),prior?:Parameters<typeof runMock>[2]){
  const {method,scenario,action,amount,option}=command;
  const pending=state.pending;
  check(method!=="transfer"||(!command.currency&&!command.bank&&!command.ending&&!command.quoted),"Use the wallet for this payment.");
  const resolving=method==="transfer"&&(scenario==="receive"||scenario==="reject");
  check(pending?resolving&&pending.action===action&&pending.amount===amount&&pending.option===option&&pending.depositCode===command.depositCode:!resolving,
    "Refresh and review the pending transfer.");
  const clean={...state};
  delete clean.pending;
  const result=apply(clean,command,now);
  let outcome:ReturnType<typeof runMock>;
  try{
    outcome=runMock({action,method:method??"wallet",scenario,amount,
      currency:command.payment?.billCurrency??command.depositCode??command.source??(action==="sell"?command.currency:undefined)??"NGN"},key,prior);
  }catch(error){
    if(error instanceof RouteUnavailable)throw new DemoError(error.message);
    throw error;
  }
  const {status}=outcome;
  if(status==="confirmed")return {...result,...outcome};
  if(status==="pending")clean.pending={action,amount,option,...(command.depositCode?{depositCode:command.depositCode}:{})};
  return {next:clean,delta:0,detail:result.detail,...outcome};
}

// Configuration is independent of the money revision. Keep the private trace
// on the same locked session as the wallet so concurrent payments preserve it.
export async function activateMockAccount(owner:string,currency:WalletCode){
 areaOf("personal");
 check(isWallet(currency),"Choose a currency.");
 return withTransaction(async db=>{
   await db.query("INSERT INTO raviion_demo.sessions(owner_id,area,snapshot) VALUES ($1,'personal',$2) ON CONFLICT DO NOTHING",[owner,initial()]);
   const {rows:[row]}=await db.query("SELECT snapshot->'accountActivations' AS records FROM raviion_demo.sessions WHERE owner_id=$1 AND area='personal' FOR UPDATE",[owner]);
   const records=row.records??{};
   if(!records[currency]){
     records[currency]=provisionMockAccount(owner,currency);
     await db.query("UPDATE raviion_demo.sessions SET snapshot=jsonb_set(snapshot,'{accountActivations}',$2::jsonb) WHERE owner_id=$1 AND area='personal'",[owner,JSON.stringify(records)]);
   }
   return {currency,status:records[currency].status,consentAt:records[currency].consentAt};
 });
}
