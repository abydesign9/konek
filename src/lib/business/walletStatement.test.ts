import {describe,it,expect} from "vitest";
import {mayReadStatement,statementPeriod,statementCSV} from "./walletStatement";

describe("business wallet reporting",()=>{
 it("limits detailed reports to finance and workspace managers",()=>{
  for(const role of ["owner","finance","finance_viewer","admin"])expect(mayReadStatement(role)).toBe(true);
  for(const role of ["viewer","marketing","preparer","hr","approver",""])expect(mayReadStatement(role)).toBe(false);
 });
 it("checks actual UTC days, inclusive limits and supported currencies",()=>{
  const period=(from:string,to:string,currency="NGN")=>statementPeriod(new URLSearchParams({from,to,currency}));
  expect(period("2028-02-29","2028-02-29")).toBeTruthy();
  expect(period("2027-02-29","2027-03-01")).toBeNull();
  expect(period("2027-01-02","2027-01-01")).toBeNull();
  expect(period("2027-01-01","2027-04-03")).toBeTruthy();
  expect(period("2027-01-01","2027-04-04")).toBeNull();
  expect(period("2027-01-01","2027-01-02","CAD")).toBeNull();
 });
 it("preserves integer precision and guards formula-like text",()=>{
  const result=statementCSV({from:"2027-01-01",to:"2027-01-01",currency:"NGN",opening:"9007199254740995",closing:"9007199254740990",
   entries:[{at:"2027-01-01",kind:"=example",reference:"TEST",amount:"-5",balance:"9007199254740990"}]});
  expect(result).toContain('"9007199254740995"');
  expect(result).toContain("'=example");
  expect(result).toContain("'-5");
 });
});
