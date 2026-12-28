import {check} from "@/lib/books/math";

// Pure test instruments only. Both callers must pass the existing synthetic
// database or protected preview access check before recording any event.
export type TestMethod="card"|"transfer"|"wallet";
export type TestResult="pending"|"confirmed"|"failed";
interface DevelopmentAdapter {
  method:TestMethod;
  start:(scenario:unknown)=>TestResult;
  resolve?:(decision:unknown)=>"confirmed"|"failed";
}
const card:DevelopmentAdapter={
  method:"card",
  start(scenario){
    check(scenario==="approve"||scenario==="decline","Choose a test card.");
    return scenario==="approve"?"confirmed":"failed";
  }
};
const transfer:DevelopmentAdapter={
  method:"transfer",
  start(scenario){
    check(scenario===undefined||scenario==="pending","Transfers must start pending.");
    return "pending";
  },
  resolve(decision){
    check(decision==="receive"||decision==="reject","Choose the transfer result.");
    return decision==="receive"?"confirmed":"failed";
  }
};
const wallet:DevelopmentAdapter={
  method:"wallet",
  start(scenario){
    check(scenario===undefined||scenario==="approve","Unsupported wallet request.");
    return "confirmed";
  }
};
export function developmentAdapter(method:unknown):DevelopmentAdapter{
  check(method==="wallet"||method==="card"||method==="transfer","Choose a test method.");
  return {card,transfer,wallet}[method];
}
