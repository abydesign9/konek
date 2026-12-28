import {it,expect} from "vitest";
import {inspectRoster,rosterHeader,nextMonth,requirements,routes} from "./routing";

it("carries month boundaries without local time drift or salary data",()=>{
 expect(nextMonth("2026-12-31")).toEqual({starts:"2027-01-01",ends:"2027-01-31"});
 expect(nextMonth("2028-01-31").ends).toBe("2028-02-29");
});
it("keeps the two flagged roster lines visible and rejects scanned documents",()=>{
 const users=Array.from({length:22},(_,i)=>({employee:String(i),email:i+"@example.invalid",eligible:true,beneficiary:"TEST-PAY-"+i}));
 const source=[rosterHeader,...users.map((u,i)=>["E"+(i===20?0:i),u.email,i===8?"TEST-WRONG":u.beneficiary].join(","))].join("\n");
 const result=inspectRoster(source,users);
 expect(result.filter(x=>!x.issue)).toHaveLength(20);
 expect(result.filter(x=>x.issue).map(x=>[x.row-1,x.issue])).toEqual([[9,"Beneficiary not verified"],[21,"Duplicate staff ID"]]);
 expect(inspectRoster(source.replace("TEST-WRONG","TEST-PAY-8").replace("E0,20@","E20,20@"),users).every(x=>!x.issue)).toBe(true);
 for(const bad of ["%PDF-1.4", "PK",rosterHeader])expect(()=>inspectRoster(bad,users)).toThrow();
});
it("takes the union of applicable roles, including when an allocation is unspecified",()=>{
 const rule={kind:"Any",branch:"Lagos",department:"Sales",source:"transfer",review:"Approver",floor:4510000};
 const control={threshold:8000000,rules:routes([rule,{...rule,review:"Finance",kind:"batch"}])};
 expect(requirements(control,"batch",4510000,[{method:"transfer"}])).toEqual({count:2,roles:["approver","finance"]});
 expect(requirements(control,"batch",4509999,[{method:"transfer"}]).roles).toEqual([]);
 expect(requirements(control,"payroll",4510000,[{branch:"lagos",department:"sales",method:"transfer"}]).roles).toEqual(["approver"]);
 expect(requirements(control,"batch",9000000,[{method:"wallet"}])).toEqual({count:2,roles:[]});
 expect(()=>routes([{...rule,review:"Maker"}])).toThrow();
});
