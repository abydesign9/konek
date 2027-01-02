// Candidate roles for offline tests only. This module is loaded from the database
// service, never from the shared catalogue. It has no HTTP or credential adapter.
import {createHash} from "node:crypto";
import {developmentAdapter,type TestMethod,type TestResult} from "@/lib/payments/development";
import {isWallet,type WalletCode} from "./exchange";
import type {Action} from "./catalog";

if(typeof window!=="undefined")throw Error("Server module");

// These are proposed routes, not endorsements, contracts or coverage claims.
export const candidates={
  accounts:["safe_haven","anchor","onepipe","product_studio_vfd","sterling_embedded","providus_unity"],
  virtual:["monnify","nomba","anchor","safe_haven"],
  local:["fincra","monnify","nomba","flutterwave"],
  payout:["fincra","flutterwave"],
  collection:["paystack","flutterwave","nomba","monnify"],
  cards:["sudo_africa"],
  education:["easytransfer"],
  esim:["esim_access","esim_go"],
  utilities:["vtpass","fincra"],
  airtime:["vtpass","reloadly"],
  internationalTopup:["reloadly"],
  internal:["raviion"]
} as const;
type Role=keyof typeof candidates;
type Partner=(typeof candidates)[Role][number];
const roleByAction={
  save:"accounts",release:"accounts",convert:"accounts",sell:"accounts",squad:"accounts",
  fund:"collection",businessFund:"collection",agentFund:"collection",virtual:"virtual",
  send:"local",withdraw:"local",vendor:"local",businessTransfer:"local",payroll:"local",distribution:"local",
  abroad:"payout",travel:"payout",
  issue:"cards",spend:"cards",freeze:"cards",unfreeze:"cards",limit:"cards",businessCard:"cards",
  tuition:"education",fees:"education",esim:"esim",renew:"esim",install:"esim",
  electricity:"utilities",cable:"utilities",exam:"utilities",betting:"utilities",
  airtime:"airtime",data:"airtime",router:"airtime",run:"airtime",call:"airtime",sale:"airtime",
  international:"internationalTopup",roaming:"internationalTopup",gift:"internationalTopup",
  market:"collection",collect:"collection",paid:"collection",refund:"collection",registration:"collection",
  campaign:"collection",subscription:"collection",commerce:"collection",
  schedule:"internal",cancel:"internal",commission:"internal",invoice:"internal",request:"internal",reset:"internal"
} satisfies Record<Action,Role>;

type Intent={
 action:Action;method:TestMethod;scenario?:string;amount:number;currency:WalletCode;
};
type Trace={mode:"mock";role:Role;partner:Partner;reference:string;status:TestResult;amount:number;currency:WalletCode};
type Result={status:TestResult;trace:Trace};
export class RouteUnavailable extends Error {
 constructor(){super("Test service unavailable.");}
}
function roleFor(intent:Intent):Role{
 if(intent.method==="transfer"&&["fund","businessFund","agentFund"].includes(intent.action))return "virtual";
 return roleByAction[intent.action];
}
function select(role:Role,prior?:Trace):Partner{
 const allowed:readonly Partner[]=candidates[role];
 const setting=process.env["RAVIION_MOCK_"+role.toUpperCase()]?.trim();
 const choice=prior?.partner||setting||allowed[0];
 const partner=allowed.find(name=>name===choice);
 if(!partner)throw new RouteUnavailable();
 return partner;
}

// A real adapter must be commissioned separately with reconciliation and a
// durable outbox. Never make an external call inside a wallet transaction.
interface MockAdapter {
 execute(intent:Intent,key:string,prior?:Trace):Result;
}
function mockFor(role:Role,partner:Partner):MockAdapter{
 return {execute(intent,key,prior){
   const {method,scenario,amount,currency}=intent;
   const instrument=developmentAdapter(method);
   const resolving=method==="transfer"&&(scenario==="receive"||scenario==="reject");
   if(prior&&(!resolving||prior.mode!=="mock"||prior.status!=="pending"||
     prior.role!==role||prior.partner!==partner||prior.amount!==amount||prior.currency!==currency))
     throw new RouteUnavailable();
   const status=resolving?instrument.resolve!(scenario):instrument.start(scenario);
   const reference=prior?.reference??createHash("sha256").update(JSON.stringify([role,partner,key])).digest("hex");
   return {status,trace:{mode:"mock",role,partner,reference,status,amount,currency}};
 }};
}

export function runMock(intent:Intent,key:string,prior?:Trace):Result{
 if(!key||!Object.hasOwn(roleByAction,intent.action)||!isWallet(intent.currency)||
    !Number.isSafeInteger(intent.amount)||intent.amount<0)throw new RouteUnavailable();
 const role=roleFor(intent);
 return mockFor(role,select(role,prior)).execute(intent,key,prior);
}

// Provision only the mock account capability. No payment or account numbers.
export function provisionMockAccount(owner:string,currency:WalletCode){
 if(!owner||!isWallet(currency))throw new RouteUnavailable();
 const partner=select("accounts");
 const reference=createHash("sha256").update(JSON.stringify(["activation",owner,currency,partner])).digest("hex");
 return {mode:"mock",partner,reference,consentAt:new Date().toISOString(),status:"active"};
}
