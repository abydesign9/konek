import {expect,it} from "vitest";
import {contactInput,customerRows} from "./contacts";
import {csv} from "./report";

it("normalises the import headings and preserves phone numbers as text",()=>{
  expect(customerRows([[" name ","phone"],["Ada","08011111111"]])).toEqual([{name:"Ada",phone:"08011111111"}]);
  expect(csv([["=cmd"," +234","-1","@name",'a"b']])).toEqual('"\'=cmd","\' +234","\'-1","\'@name","a""b"');
});
it("rejects malformed, oversized, duplicate and unknown columns",()=>{
  for(const table of [[["email"],["Ada"]],[["name","name"],["Ada","Ada"]],[["name","extra"],["Ada",""]],
    [["name"],["Ada"],[" ada "]],[["name","phone"],["Ada"]],[["name"],...Array.from({length:51},(_,i)=>[String(i)])]])
    expect(()=>customerRows(table)).toThrow();
});
it("validates contact details and ignores client permission fields",()=>{
  expect(contactInput({name:" Ada ",role:"owner"}).details).not.toHaveProperty("role");
  for(const bad of [{name:" "},{email:"bad"},{notes:"a".repeat(501)},{type:"other"},{preferredCurrency:"JPY"}])
    expect(()=>contactInput({name:"Ada",...bad})).toThrow();
});
