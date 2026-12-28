import {query} from "@/lib/db";
import type {PurchaseParams,PurchaseResult,VendorAdapter} from "./types";

const services=new Map([["MTN","mtn"],["Airtel","airtel"],["Glo","glo"],["9mobile","etisalat"]]);

function configured(){
  return process.env.VERCEL_ENV==="production" && process.env.ENABLE_MOCKS==="false" &&
    Boolean(process.env.VTPASS_API_KEY?.trim()&&process.env.VTPASS_SECRET_KEY?.trim());
}
export function airtimeLive(){
  return configured() && process.env.VTPASS_AIRTIME==="live" &&
    process.env.KONEK_PROVIDER_DISABLED!=="true" && process.env.KONEK_PROGRAMME_REVOKED!=="true";
}
export function validAirtime(p:PurchaseParams){
  return p.serviceType==="airtime" && services.has(p.network||"") && /^0[789]\d{9}$/.test(p.phone||"") &&
    p.currency==="NGN" && !p.planExternalId && Number.isSafeInteger(p.amountMinor) &&
    p.amountMinor>=10000 && p.amountMinor%100===0;
}

export function requestId(id:string,now=new Date()){
  const lagos=new Date(now.getTime()+3600000).toISOString().replace(/\D/g,"").slice(0,12);
  return lagos+id.replaceAll("-","");
}

async function post(endpoint:"pay"|"requery",payload:Record<string,unknown>){
  if(!configured()||endpoint==="pay"&&!airtimeLive())throw Error("VTpass unavailable");
  const response=await fetch("https://vtpass.com/api/"+endpoint,{
    method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000),
    headers:{"Content-Type":"application/json","api-key":process.env.VTPASS_API_KEY!.trim(),"secret-key":process.env.VTPASS_SECRET_KEY!.trim()},
    body:JSON.stringify(payload)
  });
  if(!response.ok)throw Error("VTpass acknowledgement unavailable");
  return response.json();
}

type Reply={code?:string;requestId?:string;content?:{transactions?:{status?:string;unique_element?:string;amount?:number|string;product_name?:string;transactionId?:string}}};
export function outcome(data:Reply,ref:string,p:PurchaseParams,initial:boolean):PurchaseResult{
  const pending:PurchaseResult={vendorRef:ref,status:"pending"};
  if(!data||!validAirtime(p)||data.requestId!==ref)return pending;
  const t=data.content?.transactions;
  if(initial&&["091","011","012","013"].includes(data.code||"")&&!t?.status)
    return {vendorRef:ref,status:"failed",notAccepted:true,raw:{code:data.code}};
  if(!t||t.unique_element!==p.phone||!/^\d+(\.0+)?$/.test(String(t.amount))||Number(t.amount)!==p.amountMinor/100)return pending;
  const product=String(t.product_name||"").toLowerCase();
  const network=services.get(p.network!)!;
  if(!product.includes("airtime")||!(product.includes(network)||network==="etisalat"&&product.includes("9mobile")))return pending;
  if(typeof t.transactionId!=="string"||!/^\d{1,64}$/.test(t.transactionId))return pending;
  const raw={transactionId:t.transactionId,code:data.code};
  if((data.code==="000"||!initial&&data.code==="001")&&t.status==="delivered")return {vendorRef:ref,status:"delivered",raw};
  if(data.code==="016"&&t.status==="failed")return {vendorRef:ref,status:"failed",raw};
  return pending;
}

export async function requeryAirtime(ref:string){
  if(!configured()||!/^\d{12}[a-f0-9]{32}$/.test(ref))return {status:"pending" as const};
  const {rows:[row]}=await query(`SELECT id,recipient,amount_minor FROM transactions
    WHERE vendor='vtpass' AND type='airtime' AND currency='NGN' AND status='pending_vendor'
    AND vendor_ref=$1 AND replace(id::text,'-','')=substr($1,13) AND recipient->>'businessAccountId' IS NULL`,[ref]);
  if(!row)return {status:"pending" as const};
  const p:PurchaseParams={serviceType:"airtime",currency:"NGN",reference:row.id,network:row.recipient.network,phone:row.recipient.phone,amountMinor:Number(row.amount_minor)};
  return outcome(await post("requery",{request_id:ref}),ref,p,false);
}
export const vtpass:VendorAdapter={
 id:"vtpass",
 capabilities:{services:["airtime"],supportsRequery:true,supportsWebhooks:false,supportsBalance:false,supportsCatalog:false,deliveryMode:"mixed"},
 async purchase(p){
   if(!validAirtime(p)||!airtimeLive())throw Error("Invalid airtime request");
   // The reservation transaction saved this exact ID before any network call.
   const {rows:[row]}=await query(`SELECT t.vendor_ref FROM transactions t JOIN reservations r ON t.id=r.txn_id
     WHERE t.id=$1 AND t.vendor='vtpass' AND t.type='airtime' AND t.currency='NGN' AND t.amount_minor=$2
     AND t.recipient->>'phone'=$3 AND t.recipient->>'network'=$4 AND t.status='pending_vendor'
     AND t.recipient->>'businessAccountId' IS NULL AND r.status='held' AND r.amount_minor=t.amount_minor AND r.user_id=t.user_id`,
     [p.reference,p.amountMinor,p.phone,p.network]);
   const ref=row?.vendor_ref;
   if(!ref||ref.slice(12)!==p.reference.replaceAll("-",""))throw Error("Missing airtime reservation");
   try{
     return outcome(await post("pay",{request_id:ref,serviceID:services.get(p.network!),amount:p.amountMinor/100,phone:p.phone}),ref,p,true);
   }catch{return {vendorRef:ref,status:"pending"};}
 },
 verify:requeryAirtime,
 async balance(){throw Error("Balance enquiry not configured");},
 async health(){return configured();}
};
