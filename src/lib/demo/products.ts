import airalo from "./airalo.json";
import type {Action} from "./catalog";
import type {Rates} from "./exchange";
import {COUNTRIES} from "../intl/carriers";
import {countries} from "./countries";

type Product={id:string;label:string;country:string;minor?:number;currency?:"NGN"|"GBP"|"EUR"|"USD";days?:number;url?:string};
export function products(action:Action,country:string):Product[]{
 if(!countries.some(c=>c.code===country))return [];
 const plans:Product[]=[];
 function add(key:string,label:string,minor?:number,currency:Product["currency"]="NGN",days?:number,url?:string){
  plans.push({id:[action,country,key].join(":"),country,label,minor,currency,days,url});
 }
 if(action==="esim"){
  const entry=Object.entries(airalo).find(([code])=>code===country)?.[1];
  entry?.plans.forEach(([days,gb,symbol,cost])=>{
   const currency=symbol==="€"?"EUR":symbol==="£"?"GBP":"USD";
   add([days,gb,currency,cost].join("-"),"Airalo · "+(gb==="Unlimited"?gb:gb+" GB")+" · "+days+" days",Number(cost),currency,Number(days),"https://www.airalo.com/"+entry.slug+"-esim");
  });
 }
 if(action==="fees"||action==="tuition"){
  if(action==="fees"&&country==="GB")add("oxford","Oxford · Taught graduate application",7500,"GBP",undefined,"https://www.ox.ac.uk/admissions/graduate/application-guide/declaration-and-payment/application-fee");
  if(action==="fees"&&country==="US")add("stanford","Stanford · First-year application",10000,"USD",undefined,"https://admission.stanford.edu/apply/first-year/fee.html");
  const schools:Record<string,string[]>={GB:["University of Oxford","University of Cambridge"],US:["Stanford University","Harvard University"],NG:["University of Lagos","University of Ibadan","University of Nigeria, Nsukka","Covenant University"],DE:["Technical University of Munich"],FR:["Sorbonne University"],IE:["Trinity College Dublin"],CA:["University of Toronto"],GH:["University of Ghana"],ZA:["University of Cape Town"],KE:["University of Nairobi"]};
  for(const school of schools[country]??[])add(school,school+" · Invoice amount");
  add("invoice","Other institution · Invoice amount");
 }
 if(["airtime","data","international","roaming","router"].includes(action)){
  if(country==="NG"&&["data","roaming","router"].includes(action)){
   add("daily","MTN · 110 MB · 24 hours",10000,"NGN",1,"https://www.mtn.ng/data/data-plans/");
   add("weekly","MTN · 15 GB · 7 days",400000,"NGN",7,"https://www.mtn.ng/data/data-plans/");
   add("quarter","Airtel · 300 GB · 90 days",5000000,"NGN",90,"https://www.airtel.com.ng/ng/personal/data/data_offers/data_plans");
  }
  for(const carrier of COUNTRIES.find(c=>c.code===country)?.carriers??[])add(carrier.id,carrier.name+" · Enter amount");
 }
 return plans;
}
export function findProduct(action:Action,id?:string){
 return id?products(action,id.split(":")[1]).find(p=>p.id===id):undefined;
}
export function cost(plan:Product|undefined,rates?:Rates){
 if(!plan?.minor||!plan.currency)return;
 if(plan.currency==="NGN")return plan.minor;
 const rate=rates?.[plan.currency];
 if(!rate||!Number.isFinite(rate)||rate<=0)throw Error("Rate unavailable");
 return Number((BigInt(plan.minor)*BigInt(Math.round(rate*1e6))+500000n)/1000000n);
}
