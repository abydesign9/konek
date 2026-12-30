import {expect,it} from "vitest";
import {scheduledDate,lineAmount} from "./invoiceReview";
import {applicationReview,type Field} from "../registration/model";

it("shows the UTC calendar date across month and year boundaries",()=>{
 expect(scheduledDate("2028-03-03",-3)).toBe("2028-02-29");
 expect(scheduledDate("2026-12-31",7)).toBe("2027-01-07");
 expect(scheduledDate("2026-12-31",0)).toBe("2026-12-31");
});
it("does not display bad line values as money",()=>{
 expect(lineAmount(3,2500,500)).toBe(7000);
 for(const input of [[1,1,2],[0,1,0],[1,-1,0],[0.5,20,0],[2,Number.MAX_SAFE_INTEGER,0]])expect(lineAmount(input[0],input[1],input[2])).toBeNull();
});
const fields:Field[]=[{section:"About",label:"Name",key:"name",type:"text",required:true},
 {section:"About",label:"Certificate",key:"proof",type:"file",required:true,when:"name",equals:"Studio"}];
const doc={category:"customer",slot:"proof",status:"Rejected",version:1};
it("respects conditions and checks only the latest applicant evidence",()=>{
 expect(applicationReview(fields,{},[],false)).toContain("Complete Name");
 expect(applicationReview(fields,{name:"Other"},[],false)).toEqual([]);
 expect(applicationReview(fields,{name:"Studio"},[{...doc,category:"official"}],false)).toEqual(["Upload Certificate"]);
 expect(applicationReview(fields,{name:"Studio"},[doc],false)).toEqual(["Replace Certificate"]);
 expect(applicationReview(fields,{name:"Studio"},[{...doc,version:2,status:"Pending"},doc],false)).toEqual([]);
});
it("requires evidence for proof even with no named slot",()=>{
 expect(applicationReview([],{},[],true)).toEqual(["Attach the requested evidence."]);
 expect(applicationReview([],{},[doc],true)).toEqual(["Replace proof"]);
});
