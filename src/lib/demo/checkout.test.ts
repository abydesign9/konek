import {it,expect} from "vitest";
import {checkoutError} from "./checkout.server";

const bill={method:"wallet",payment:{billCurrency:"NGN",payFrom:"GBP",debit:16},ending:"3210"};
it("checks bank and recipient details on the same paths as the forms",()=>{
 for(const action of ["send","withdraw"]){
   const cmd={...bill,action,bank:"044"};
   expect(checkoutError(cmd)).toBeUndefined();
   expect(checkoutError({...cmd,bank:"missing"})).toBeTruthy();
   expect(checkoutError({...cmd,ending:""})).toBeTruthy();
 }
});
it("requires a recipient country and a current transfer quote",()=>{
 const cmd={...bill,payment:undefined,action:"abroad",recipientCountry:"NG",source:"GBP",destination:"NGN",quoted:100};
 expect(checkoutError(cmd)).toBeUndefined();
 expect(checkoutError({...cmd,recipientCountry:undefined})).toBeTruthy();
 expect(checkoutError({...cmd,quoted:undefined})).toBeTruthy();
});
it("requires a plan or option for catalogue services",()=>{
 for(const action of ["data","airtime","fees","tuition","roaming","international","router","esim"]){
   expect(checkoutError({...bill,action})).toBeTruthy();
   expect(checkoutError({...bill,action,planId:"selected"})).toBeUndefined();
 }
 for(const [action,selection] of Object.entries({electricity:"Ikeja Electric",cable:"DStv",exam:"WAEC",gift:"Shopping"})){
   expect(checkoutError({...bill,action,selection})).toBeUndefined();
   expect(checkoutError({...bill,action,selection:"missing"})).toBeTruthy();
 }
});
it("separates card, transfer, wallet and internal methods",()=>{
 expect(checkoutError({...bill,action:"spend",method:"card"})).toBeUndefined();
 expect(checkoutError({...bill,action:"spend"})).toBeTruthy();
 expect(checkoutError({...bill,action:"virtual",depositCode:"EUR",method:"transfer"})).toBeUndefined();
 for(const input of [null,{},[],{action:"reset",method:"wallet"},{action:"fund",method:"wallet",depositCode:"NGN"}])expect(checkoutError(input)).toBeTruthy();
});
