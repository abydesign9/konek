import {it,expect} from "vitest";
import {receiptOutcome} from "./receiptOutcome";

const txnId="4091be1b-8d01-4be9-8ea2-acd641427afa";
it.each(["pending","failed","delivered"])("opens the original receipt on %s",status=>{
  expect(receiptOutcome(200,{txnId,status})).toEqual({kind:"receipt",href:"/wallet/receipt/"+txnId});
});
it("keeps uncertain outcomes away from payment confirmation",()=>{
  for(const status of [200,409,500,503]) {
    expect(receiptOutcome(status,{txnId:"../test",error:"unknown"}).kind).toBe("unconfirmed");
  }
  expect(receiptOutcome(401,{error:"Incorrect PIN"}).kind).toBe("rejected");
});
