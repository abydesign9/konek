import {expect,it} from "vitest";
import {nextCycle} from "./recurrence";

it("restores the original monthly day after a short month and leap year",()=>{
  expect(nextCycle("2027-01-31","2027-01-31","monthly",null,null)).toBe("2027-02-28");
  expect(nextCycle("2027-02-28","2027-01-31","monthly",null,null)).toBe("2027-03-31");
  expect(nextCycle("2028-02-29","2028-02-29","yearly",null,null)).toBe("2029-02-28");
  expect(nextCycle("2031-02-28","2028-02-29","yearly",null,null)).toBe("2032-02-29");
  expect(nextCycle("2027-11-30","2027-11-30","quarterly",null,null)).toBe("2028-02-29");
});
it("uses UTC and treats the final date as inclusive",()=>{
  expect(nextCycle("2027-12-28","2027-12-28","weekly",null,"2028-01-04")).toBe("2028-01-04");
  expect(nextCycle("2028-01-04","2027-12-28","weekly",null,"2028-01-04")).toBeNull();
  expect(nextCycle("2028-02-22","2028-02-22","custom",14,null)).toBe("2028-03-07");
  expect(nextCycle("2099-12-31","2099-12-31","monthly",null,null)).toBeNull();
  for(const days of [0,366,1.5,null])expect(()=>nextCycle("2027-02-01","2027-02-01","custom",days,null)).toThrow();
});
