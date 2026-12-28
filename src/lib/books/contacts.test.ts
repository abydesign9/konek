import {expect,it} from "vitest";
import {contactInput,customerRows,customerSummary} from "./contacts";
import {csv} from "./report";

it("normalises the import headings and preserves phone numbers as text",()=>{
  expect(customerRows([[" name ","phone"],["Ada","08011111111"]])).toEqual([{name:"Ada",phone:"08011111111"}]);
  expect(csv([["=cmd"," +234","-1","@name",'a"b']])).toEqual('"\'=cmd","\' +234","\'-1","\'@name","a""b"');
});
it("rejects malformed, oversized, duplicate and unknown columns",()=>{
  for(const table of [[["email"],["Ada"]],[["name","name"],["Ada","Ada"]],[["name","extra"],["Ada",""]],
    [["name"],["Ada"],[" ada "]],[["name","phone"],["Ada"]],[["name"],...Array.from({length:251},(_,i)=>[String(i)])]])
    expect(()=>customerRows(table)).toThrow();
});
it("validates contact details and ignores client permission fields",()=>{
  expect(contactInput({name:" Ada ",role:"owner"}).details).not.toHaveProperty("role");
  for(const bad of [{name:" "},{email:"bad"},{notes:"a".repeat(501)},{type:"other"},{preferredCurrency:"JPY"}])
    expect(()=>contactInput({name:"Ada",...bad})).toThrow();
});

it("keeps legacy local-midnight issue dates from displaying a negative payment duration",()=>{
 const invoice={id:"a",kind:"invoice",state:"issued",contact:"b",total:10,paid:10,issued:"2026-12-28",currency:"NGN"} as import("./model").Doc;
 const receipt={document:"a",created_at:"2026-12-27T23:01:00Z"} as import("./model").Payment;
 expect(customerSummary([invoice],[receipt],"b","NGN").days).toBe(0);
});
