import { describe,it,expect } from "vitest";
import { eligible,legalVersion } from "./intake";

describe("ID-01 eligibility",()=>{
  const intake = {residence:"NG",intendedUse:"education",adult:true,agreed:true,
    marketing:false,termsVersion:legalVersion,privacyVersion:legalVersion};
  it("allows an adult to decline marketing",()=>expect(eligible(intake)).toBe(true));
  it.each([{residence:"GB"},{intendedUse:"constructor"},{adult:false},{agreed:false},
    {marketing:"false"},{privacyVersion:"old"},{termsVersion:"old"}])("rejects invalid intake %j",change=>{
    expect(eligible({...intake,...change} as typeof intake)).toBe(false);
  });
});
