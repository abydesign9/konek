import {developmentAdapter,type TestMethod} from "@/lib/payments/development";
import {randomUUID} from "node:crypto";
import {query,withTransaction} from "@/lib/db";
import {actions,groups,options,price,ready,type Action,type Area,type Desk,type Snapshot,type Receipt} from "./catalog";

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
  return value as Area;
}
type Command={method?:TestMethod;scenario?:string;action:Action;amount:number;option:number;revision:number};
function validate(area:Area,input:unknown):Command {
  check(input&&typeof input==="object","Check the details.");
  const {action,amount,option,revision}=input as Command;
  const allowed:Action[]=groups[area];
  check(allowed.includes(action)||action==="reset","Choose an available action.");
  check(Number.isSafeInteger(option)&&option>=0&&option<(options[action]?.length??1),"Choose an example.");
  check(Number.isSafeInteger(amount)&&amount>=0&&amount<=100000000,"Enter up to ₦1,000,000.");
  check(Number.isSafeInteger(revision)&&revision>=0,"Refresh the demo.");
  const {method,scenario}=input as Command;
  if(method===undefined)return {action,amount,option,revision};
  check(method==="wallet"||method==="transfer"||method==="card","Unknown payment method.");
  check(method==="card"?scenario==="approve"||scenario==="decline":method==="transfer"?
    scenario==="pending"||scenario==="receive"||scenario==="reject":scenario==="approve","Choose a test outcome.");
  return {action,amount,option,revision,method,scenario};
}
const week=7*86400000;
export function apply(s:Snapshot,{action:a,amount:n,option}:Command,now:number){
  check(ready(a,s,now),"This action is no longer available. Refresh the demo.");
  const required=price(a,s);
  check(required===undefined?n>0:n===required,"Check the amount and try again.");
  let delta=0;
  let detail=options[a]?.[option]??actions[a];
  const next={...s};
  switch(a){
    case "reset":return {next:initial(),delta:initial().balance-s.balance,detail:"Test balance reset"};
    case "agentFund":case "virtual":case "businessFund":case "fund":delta=n;break;
    case "request":next.request=n;next.payer=detail;break;
    case "collect":delta=n;detail=s.payer;next.request=0;next.payer="";break;
    case "convert":{
      const cents=Math.floor(n/1500);
      check(cents>0,"Convert at least ₦15.");
      delta=-n;next.usd+=cents;detail="Received $"+(cents/100).toFixed(2);break;
    }
    case "issue":case "unfreeze":next.card="active";break;
    case "freeze":next.card="frozen";break;
    case "limit":check(n>=s.spent,"The limit cannot be lower than what you’ve spent.");next.limit=n;break;
    case "spend":check(s.spent+n<=s.limit,"This payment exceeds your test card limit.");next.spent+=n;delta=-n;break;
    case "esim":next.esim="ready";next.expires=now+week;delta=-n;break;
    case "install":next.esim="installed";break;
    case "renew":next.expires=Math.max(now,s.expires)+week;delta=-n;break;
    case "schedule":next.schedule=n;break;
    case "cancel":next.schedule=0;break;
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
  next.balance+=delta;
  check(next.balance>=0,"Your test account balance is too low.");
  check(Number.isSafeInteger(next.balance)&&next.balance<=1000000000,"The test balance limit is ₦10,000,000.");
  return {next,delta,detail};
}
const read=`SELECT revision,snapshot AS state,COALESCE((SELECT jsonb_agg(x.receipt ORDER BY x.revision DESC)
  FROM (SELECT revision,receipt FROM raviion_demo.activity WHERE owner_id=$1 AND area=$2 ORDER BY revision DESC LIMIT 50) x),'[]'::jsonb) AS history
  FROM raviion_demo.sessions WHERE owner_id=$1 AND area=$2`;
export async function desk(owner:string,value:unknown):Promise<Desk>{
  const area=areaOf(value);
  return (await query<Desk>(read,[owner,area])).rows[0]??{revision:0,state:initial(),history:[]};
}
export async function perform(owner:string,value:unknown,requestId:string,input:unknown){
  const area=areaOf(value),command=validate(area,input);
  check(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId),"Check the reference.");
  return withTransaction(async db=>{
    const ids=[owner,area];
    await db.query("INSERT INTO raviion_demo.sessions(owner_id,area,snapshot) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",[...ids,initial()]);
    const {rows:[session]}=await db.query("SELECT revision,snapshot FROM raviion_demo.sessions WHERE owner_id=$1 AND area=$2 FOR UPDATE",ids);
    const {rows:[prior]}=await db.query("SELECT command=$4::jsonb AS same,receipt FROM raviion_demo.activity WHERE owner_id=$1 AND area=$2 AND request_id=$3",[...ids,requestId,command]);
    if(prior){
      check(prior.same,"This reference has already been used.");
      return prior.receipt as Receipt;
    }
    check(session.revision===command.revision,"Your test account has changed. Refresh and check the latest activity.");
    const now=Date.now();
    const {next,delta,detail,status}=simulate(session.snapshot,command,now);
    const receipt:Receipt={method:command.method,status,action:command.action,amount:command.amount,detail,delta,balance:next.balance,
      ref:"DEMO-"+randomUUID().slice(0,8).toUpperCase(),at:new Date(now).toISOString()};
    await db.query("UPDATE raviion_demo.sessions SET revision=revision+1,snapshot=$3 WHERE owner_id=$1 AND area=$2",[...ids,next]);
    await db.query("INSERT INTO raviion_demo.activity(owner_id,area,revision,request_id,command,receipt) VALUES ($1,$2,$3,$4,$5,$6)",[...ids,command.revision+1,requestId,command,receipt]);
    await db.query("DELETE FROM raviion_demo.activity WHERE owner_id=$1 AND area=$2 AND revision<=$3",[...ids,command.revision-49]);
    return receipt;
  });
}

// Only the isolated snapshot changes. A pending transfer locks its exact terms
// until the tester accepts or rejects it against the current revision.
export function simulate(state:Snapshot,command:Command,now:number){
  const {method,scenario,action,amount,option}=command;
  const pending=state.pending;
  const resolving=method==="transfer"&&(scenario==="receive"||scenario==="reject");
  check(pending?resolving&&pending.action===action&&pending.amount===amount&&pending.option===option:!resolving,
    "Refresh and review the pending transfer.");
  const clean={...state};
  delete clean.pending;
  const result=apply(clean,command,now);
  const adapter=developmentAdapter(method??"wallet");
  const status=resolving?adapter.resolve!(scenario):adapter.start(scenario);
  if(status==="confirmed")return {...result,status};
  if(status==="pending")clean.pending={action,amount,option};
  return {next:clean,delta:0,detail:result.detail,status};
}
