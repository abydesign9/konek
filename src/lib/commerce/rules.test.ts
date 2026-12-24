import {expect,it} from "vitest";
import {parsePayroll,header,price} from "./rules";
it("flags mixed currencies, duplicates, missing accounts and malformed amounts",()=>{
 const p=parsePayroll([header,"1,A,NGN,1.25,R","1,A,NGN,1,S","3,A,USD,1,T","4,X,NGN,2,U","5,A,NGN,1.005,V","6,A,NGN,1,R"].join("\n"),["A"]);
 expect(p.errors).toHaveLength(5);expect(p.total).toBe(5125);
});
it("uses integer USD cents and merchant tax",()=>{
 expect(price([{name:"Support",quantity:3,unit:100}],20,30)).toBe(310);
 expect(()=>price([{name:"Support",quantity:1.2,unit:100}],0,0)).toThrow();
});
