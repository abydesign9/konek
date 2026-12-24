import { expect,it } from "vitest";
import { audienceAllows } from "./capabilities";
it("defaults closed for unknown audiences, outages and emergency stops",()=>{
  for(const mode of ["off","maintenance","emergency","other"])
    expect(audienceAllows(mode,"internal")).toBe(false);
  expect(audienceAllows("public","unknown")).toBe(false);
  expect(audienceAllows("internal","invited")).toBe(false);
  expect(audienceAllows("invited","public")).toBe(false);
  expect(audienceAllows("invited","internal")).toBe(true);
});
