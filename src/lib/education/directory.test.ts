import {expect,it} from "vitest";
import {currentSchool,monthlyPayment,invoice} from "@/vendors/education/directory";
it("retires stale and unknown instructions",()=>{
 expect(currentSchool("north",Date.parse("2027-12-01"))).toBeUndefined();
 expect(currentSchool("unknown")).toBeUndefined();
 expect(invoice("unknown")).toBeUndefined();
});
it("estimates repayments with or without interest and rejects invalid terms",()=>{
 expect(monthlyPayment(1200,0,12)).toBe(100);
 expect(monthlyPayment(1200,12,12)).toBe(106.62);
 expect(monthlyPayment(1200,-1,12)).toBeNull();
 expect(monthlyPayment(1200,12,0)).toBeNull();
});
