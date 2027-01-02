import {isWallet} from "./exchange";
import {payable} from "./servicePayment";
import {findBank} from "@/lib/payout/banks";
import {choices,groups,type Action} from "./catalog";

const needsReference:Action[]=["airtime","data","international","roaming","router","betting",
  "electricity","cable","fees","tuition","request","abroad","send","withdraw"];
const needsPlan:Action[]=["esim","fees","tuition","international","roaming","data","airtime","router"];
const needsOption:Action[]=["electricity","cable","exam","gift"];

// Match the Personal checkout contract before attempting a PIN check. The
// locked write independently validates the plan, price, funds and revision.
export function checkoutError(input:unknown,legacyForm=false):string|undefined{
 if(!input||typeof input!=="object"||Array.isArray(input))return "Check the payment details.";
 const data=input as Record<string,unknown>;
 const action=data.action as Action;
 if(!groups.personal.some(a=>a===action))return "Choose an available action.";
 if(action==="fund"||action==="virtual"){
   if(!isWallet(data.depositCode)||(data.method!=="transfer"&&(data.method!=="card"||action!=="fund")))
     return "Choose a destination wallet and funding method.";
 }else if(data.method!==(action==="spend"?"card":"wallet"))return "Choose an available payment method.";
 if(payable.includes(action)&&!data.payment)return "Select a wallet and review your debit.";
 if(needsPlan.includes(action)&&!data.planId&&!legacyForm)return "Select a current plan or provider.";
 if(needsOption.includes(action)&&(typeof data.selection!=="string"||!choices[action]?.includes(data.selection)))return "Choose a listed option.";
 if(needsReference.includes(action)&&(typeof data.ending!=="string"||!/^\d{4}$/.test(data.ending)))
   return "Check the recipient or payment reference.";
 if(["send","withdraw"].includes(action)&&(typeof data.bank!=="string"||!findBank(data.bank)))return "Choose a bank.";
 if(action==="abroad"&&!data.recipientCountry&&!(legacyForm&&data.selection==="Euro area"&&data.currency==="EUR"))return "Select the recipient country.";
 if(["convert","sell","abroad"].includes(action)&&(!data.quoted||(!data.currency&&!data.source)))return "Review the exchange rate.";
}

// Main still submits the original single-currency mock form. Only translate
// that shape. Never infer an FX price, foreign wallet or catalogue plan.
export function preparePersonalCheckout(data:Record<string,unknown>){
 if(!data||typeof data!=="object"||Array.isArray(data)||data.option!==0||
   !Number.isSafeInteger(data.revision)||!Number.isSafeInteger(data.amount)||
   ["payment","depositCode","source","destination","planId","recipientCountry"].some(k=>k in data))
   return checkoutError(data);
 const a=data.action as Action;
 if(!groups.personal.some(action=>action===a))return checkoutError(data);
 if(a==="fund"||a==="virtual")data.depositCode="NGN";
 if(a==="abroad"){
   // Euro area is a region, not a country. Preserve that distinction.
   if(data.selection==="United States"&&data.currency==="USD")data.recipientCountry="US";
   else if(data.selection==="United Kingdom"&&data.currency==="GBP")data.recipientCountry="GB";
   else if(data.selection!=="Euro area"||data.currency!=="EUR")return "Review the transfer destination.";
 }
 if(payable.includes(a)){
   if(choices[a]&&!choices[a]?.includes(String(data.selection)))return "Choose a listed option.";
   data.payment={payFrom:"NGN",billCurrency:"NGN",debit:data.amount};
 }
 return checkoutError(data,true);
}
