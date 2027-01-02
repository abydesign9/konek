// Prices and names are examples, never quotes or live customer details.
export const actions = {
  abroad:"International transfer",sell:"Convert to naira",save:"Add to savings",release:"Withdraw savings",
  businessFund:"Fund business wallet",businessTransfer:"Business transfer",businessCard:"Business card purchase",
  registration:"CAC registration",subscription:"Business subscription",distribution:"Distribute funds",
  campaign:"Campaign payment",travel:"Corporate travel",commerce:"Business purchase",agentFund:"Fund agent float",
  market:"Marketplace purchase",fees:"Education services",virtual:"Virtual account deposit",squad:"Group contribution",
  fund:"Add money", send:"Send money", withdraw:"Withdraw", request:"Request money", collect:"Receive requested money",
  convert:"Convert naira to dollars", issue:"Create virtual card", freeze:"Freeze card", unfreeze:"Unfreeze card",
  limit:"Change card limit", spend:"Pay by card", esim:"Buy travel eSIM", install:"Install eSIM", renew:"Renew eSIM",
  airtime:"Airtime", data:"Mobile data", electricity:"Electricity", cable:"Cable TV", betting:"Betting wallet",
  exam:"Exam PIN", gift:"Gift card", router:"Router & MiFi", international:"International airtime", roaming:"International data",
  tuition:"School fees", call:"Buy calling minutes", schedule:"Schedule a top-up", run:"Run scheduled top-up", cancel:"Cancel schedule",
  sale:"Record sale", commission:"Collect commission", invoice:"Create invoice", paid:"Receive invoice payment",
  payroll:"Pay employees", vendor:"Pay vendor", refund:"Refund invoice", reset:"Reset test balance"
} as const;
export type Action=keyof typeof actions;
export const groups={
  agent:["sale","commission","agentFund"],
  business:["invoice","paid","refund","payroll","vendor","businessFund","businessTransfer","businessCard","registration","subscription","distribution","campaign","travel","commerce"],
  personal:["abroad","sell","save","release","fund","send","withdraw","request","collect","convert","issue","freeze","unfreeze","limit","spend","esim","install","renew","airtime","data","electricity","cable","betting","exam","gift","router","international","roaming","tuition","call","schedule","run","cancel","market","fees","virtual","squad"]
} satisfies Record<string,Action[]>;
export type Area=keyof typeof groups;
export const fixed:Partial<Record<Action,number>>={
  issue:0,freeze:0,unfreeze:0,esim:500000,install:0,renew:500000,reset:0
};
export const options:Partial<Record<Action,string[]>>={
  send:["Ada · Example Bank 0012","Tobi · Sample Bank 0034","New recipient · Test Bank 0056"],
  request:["Ada","Tobi"],withdraw:["My test bank · 0123"],invoice:["Example Stores","Sample Foods"],
  payroll:["Ada and Tobi · equal shares"],vendor:["Sample Foods","Example Stores"],
  tuition:["Sample College"],esim:["Sample plan · 3 GB · 7 days"],sale:["Airtime","Data","Electricity"],
  electricity:["Test meter · 0023"],cable:["Test decoder · 1234"],spend:["Sample supermarket","Example Stores"]
};
export type Pending={depositCode?:import("./exchange").WalletCode;action:Action;amount:number;option:number};
export type Snapshot={
  pending?:Pending;gbp?:number;eur?:number;savings?:number;banks?:{code:string;ending:string}[];
  balance:number; usd:number; card:"none"|"active"|"frozen"; limit:number; spent:number;
  installedPlans?:{id?:string;expires:number}[]; esimPlan?:string; esim:"none"|"ready"|"installed"; expires:number; commission:number; sales:number;
  scheduleWallet?:import("./exchange").WalletCode; schedule:number; request:number; payer:string; invoice:number; customer:string; lastCustomer:string; refundable:number;
};
export type Receipt={billAmount?:number;billCurrency?:import("./exchange").WalletCode;rate?:number;creditedAfter?:number;sourceAfter?:number;destination?:string;received?:number;currency?:string;method?:string;status?:"confirmed"|"pending"|"failed";action:Action;detail:string;amount:number;delta:number;balance:number;ref:string;at:string};
export type Desk={revision:number;state:Snapshot;history:Receipt[]};
export function price(action:Action,s:Snapshot){
  switch(action){
    case "commission":return s.commission;
    case "collect":return s.request;
    case "paid":return s.invoice;
    case "refund":return s.refundable;
    case "run":return s.schedule;
    case "cancel":return 0;
    default:return fixed[action];
  }
}
export function ready(a:Action,s:Snapshot,now:number){
  switch(a){
    case "issue":return s.card==="none";
    case "unfreeze":return s.card==="frozen";
    case "freeze":case "limit":case "spend":return s.card==="active";
    case "esim":return s.esim!=="ready"||s.expires<=now;
    case "install":return s.esim==="ready"&&s.expires>now;
    case "renew":return s.esim!=="none";
    case "schedule":return !s.schedule;
    case "cancel":case "run":return !!s.schedule;
    case "request":return !s.request;
    case "collect":return !!s.request;
    case "invoice":return !s.invoice;
    case "paid":return !!s.invoice;
    case "refund":return !!s.refundable;
    case "commission":return !!s.commission;
    default:return true;
  }
}

export const choices:Partial<Record<Action,string[]>>={
 airtime:["MTN","Airtel","Glo","9mobile"],data:["MTN","Airtel","Glo","9mobile"],electricity:["Ikeja Electric","Eko","Abuja","Ibadan","Kano","Enugu","Port Harcourt"],
 cable:["DStv","GOtv","StarTimes"],exam:["WAEC","NECO","JAMB"],gift:["Shopping","Entertainment"],esim:["UK · 3 GB · 7 days","USA · 3 GB · 7 days","Europe · 3 GB · 7 days"],
 abroad:["United States","United Kingdom","Euro area"],fund:["Card","Bank transfer"],tuition:["Sample College","Sample University"],sale:["Airtime","Data","Electricity"]
};
