import {expect,it} from "vitest";
import {importRows} from "./importRows";

it("maps employee headers by name, keeping phone numbers as text",()=>{
 expect(importRows([["phone","department","network","fullName"],["08000000000","Sales","MTN","Ada"]],false)).toEqual([["Ada","Sales","mtn","08000000000"]]);
});
it("preserves leading zeroes and blocks duplicate vendors",()=>{
 const h=["name","bankCode","accountNumber"],r=["Shop","044","0012345678"];
 expect(importRows([h,r],true)).toEqual([r]);
 expect(()=>importRows([h,r,r],true)).toThrow("Duplicate");
 expect(()=>importRows([h,["Shop","044","123"]],true)).toThrow("account");
});
